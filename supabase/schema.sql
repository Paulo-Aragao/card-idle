-- ============================================================================
-- Sacred Cards Idle — contas, save na nuvem e mercado entre jogadores.
-- Cole tudo no Supabase: SQL Editor → New query → Run. Pode rodar de novo
-- (cada bloco é idempotente).
--
-- Regras:
--  * Cada jogador só lê e escreve o PRÓPRIO save (RLS + funções security definer).
--  * Toda mudança de save passa por funções com controle de versão (`rev`):
--    um aparelho desatualizado nunca sobrescreve um save mais novo.
--  * Mercado: anunciar tira a cópia do save (fica "em garantia" no anúncio);
--    comprar desconta DP do comprador, entrega a carta e deixa o DP do vendedor
--    na caixa de entrada dele — tudo numa transação só.
--  * Save v10 (cópias únicas): `data.cards = { uid: { id, star, foil, gear } }`. Um anúncio leva UMA
--    cópia (estrela e foil vão junto; os Equipamentos dela ficam com o vendedor). Cópias em qualquer
--    deck (`data.deck` e `data.decks[*].uids`) não podem ser anunciadas. Saves antigos (sem `cards`)
--    seguem pelo caminho por contagem.
-- ============================================================================

-- ---------- Perfis (nome de usuário) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,16}$'),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiles: todos logados leem" on public.profiles;
create policy "profiles: todos logados leem" on public.profiles for select to authenticated using (true);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (new.id, lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Saves ----------
create table if not exists public.saves (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  data jsonb not null,
  rev bigint not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
drop policy if exists "saves: dono lê" on public.saves;
create policy "saves: dono lê" on public.saves for select to authenticated using (auth.uid() = user_id);
-- sem policy de insert/update: escrita só pelas funções abaixo

-- ---------- Mercado ----------
create table if not exists public.listings (
  id bigint generated always as identity primary key,
  seller uuid not null references public.profiles (id) on delete cascade,
  card_id text not null check (card_id ~ '^[0-9]{3,4}$'),
  price integer not null check (price between 1 and 1000000),
  status text not null default 'open' check (status in ('open', 'sold', 'cancelled')),
  buyer uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists listings_open_idx on public.listings (status, created_at desc);
-- v10: a cópia anunciada carrega estrela (nível interno 1..6, 1 = ★0) e foil
alter table public.listings add column if not exists star integer not null default 1;
alter table public.listings add column if not exists foil boolean not null default false;
alter table public.listings drop constraint if exists listings_star_check;
alter table public.listings add constraint listings_star_check check (star between 1 and 6);
alter table public.listings enable row level security;
drop policy if exists "listings: todos logados leem" on public.listings;
create policy "listings: todos logados leem" on public.listings for select to authenticated using (true);

-- Caixa de entrada: DP de vendas esperando o vendedor abrir o jogo
create table if not exists public.inbox (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  listing_id bigint references public.listings (id) on delete set null,
  card_id text,
  dp integer not null default 0,
  from_name text,
  claimed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists inbox_user_idx on public.inbox (user_id, claimed);
alter table public.inbox enable row level security;
drop policy if exists "inbox: dono lê" on public.inbox;
create policy "inbox: dono lê" on public.inbox for select to authenticated using (auth.uid() = user_id);

-- ---------- Funções auxiliares ----------
create or replace function public._qty(p_data jsonb, p_card text) returns integer
language sql immutable as $$
  select coalesce((p_data -> 'collection' ->> p_card)::integer, 0)
$$;

create or replace function public._set_qty(p_data jsonb, p_card text, p_qty integer) returns jsonb
language sql immutable as $$
  select case when p_qty > 0
    then jsonb_set(p_data, array['collection', p_card], to_jsonb(p_qty), true)
    else p_data #- array['collection', p_card] end
$$;

-- cópias presas no deck salvo + slot de campo (não podem ir ao mercado)
create or replace function public._locked(p_data jsonb, p_card text) returns integer
language sql immutable as $$
  select (select count(*)::integer from jsonb_array_elements_text(coalesce(p_data -> 'deck', '[]'::jsonb)) d where d = p_card)
       + (case when p_data ->> 'field' = p_card then 1 else 0 end)
$$;

-- ---------- v10: cópias únicas ----------
-- a cópia `p_uid` está em algum deck (o ativo ou um salvo)?
create or replace function public._uid_locked(p_data jsonb, p_uid text) returns boolean
language sql immutable as $$
  select exists (select 1 from jsonb_array_elements_text(coalesce(p_data -> 'deck', '[]'::jsonb)) d where d = p_uid)
      or exists (
        select 1 from jsonb_array_elements(coalesce(p_data -> 'decks', '[]'::jsonb)) dk,
                      jsonb_array_elements_text(coalesce(dk -> 'uids', '[]'::jsonb)) u
        where u = p_uid)
$$;

-- cópias de `p_card` presas como Equipamento em monstros
create or replace function public._gear_used(p_data jsonb, p_card text) returns integer
language sql immutable as $$
  select count(*)::integer
  from jsonb_each(coalesce(p_data -> 'cards', '{}'::jsonb)) c,
       jsonb_array_elements_text(coalesce(c.value -> 'gear', '[]'::jsonb)) g
  where g = p_card
$$;

-- quantas cópias de `p_card` o save tem
create or replace function public._inst_count(p_data jsonb, p_card text) returns integer
language sql immutable as $$
  select count(*)::integer from jsonb_each(coalesce(p_data -> 'cards', '{}'::jsonb)) c where c.value ->> 'id' = p_card
$$;

-- tira a cópia `p_uid` (e acerta a contagem derivada `collection`)
create or replace function public._take_inst(p_data jsonb, p_uid text) returns jsonb
language sql immutable as $$
  select _set_qty(p_data #- array['cards', p_uid], p_data -> 'cards' -> p_uid ->> 'id',
                  _qty(p_data, p_data -> 'cards' -> p_uid ->> 'id') - 1)
$$;

-- põe uma cópia nova `p_uid` de `p_card` (sem Equipamentos) e acerta `collection`
create or replace function public._give_inst(p_data jsonb, p_uid text, p_card text, p_star integer, p_foil boolean) returns jsonb
language sql immutable as $$
  select _set_qty(
    jsonb_set(case when p_data ? 'cards' then p_data else jsonb_set(p_data, '{cards}', '{}'::jsonb) end,
              array['cards', p_uid],
              jsonb_build_object('id', p_card, 'star', greatest(1, least(6, coalesce(p_star, 1))), 'foil', coalesce(p_foil, false), 'gear', '[]'::jsonb), true),
    p_card, _qty(p_data, p_card) + 1)
$$;

-- uid novo que não existe no save (base: prefixo + id do anúncio; o cliente aceita [a-z0-9]{1,12})
create or replace function public._new_uid(p_data jsonb, p_prefix text, p_id bigint) returns text
language plpgsql immutable as $$
declare
  u text := p_prefix || p_id::text;
  k integer := 0;
begin
  while (p_data -> 'cards') ? u loop
    k := k + 1;
    u := p_prefix || p_id::text || 'z' || k::text;
  end loop;
  return u;
end $$;

create or replace function public._dp(p_data jsonb) returns integer
language sql immutable as $$
  select greatest(0, coalesce((p_data ->> 'dp')::integer, 0))
$$;

-- ---------- Save: ler / gravar ----------
create or replace function public.pull_save() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select jsonb_build_object('rev', rev, 'data', data, 'updated_at', updated_at) from saves where user_id = auth.uid()),
    jsonb_build_object('rev', 0, 'data', null)
  )
$$;

-- p_rev = versão que o aparelho tem; p_force = sobrescrever mesmo assim (escolha explícita do jogador)
create or replace function public.push_save(p_data jsonb, p_rev bigint, p_force boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cur record;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 600000 then raise exception 'invalid_save'; end if;
  select * into cur from saves where user_id = uid for update;
  if not found then
    insert into saves (user_id, data, rev) values (uid, p_data, 1);
    return jsonb_build_object('ok', true, 'rev', 1);
  end if;
  if p_rev <> cur.rev and not p_force then
    return jsonb_build_object('ok', false, 'rev', cur.rev, 'data', cur.data);
  end if;
  update saves set data = p_data, rev = cur.rev + 1, updated_at = now() where user_id = uid;
  return jsonb_build_object('ok', true, 'rev', cur.rev + 1);
end $$;

-- ---------- Mercado: anunciar ----------
-- v10: `p_uid` = a cópia (obrigatória para monstros; Campo/Equipamento são iguais entre si, vale qualquer livre)
drop function if exists public.create_listing(text, integer);
create or replace function public.create_listing(p_card text, p_price integer, p_uid text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  s record;
  qty integer;
  open_count integer;
  new_id bigint;
  inst jsonb;
  pick text := p_uid;
  st integer := 1;
  fo boolean := false;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_price is null or p_price < 1 or p_price > 1000000 then raise exception 'invalid_price'; end if;
  select count(*) into open_count from listings where seller = uid and status = 'open';
  if open_count >= 20 then raise exception 'too_many_listings'; end if;
  select * into s from saves where user_id = uid for update;
  if not found then raise exception 'no_save'; end if;

  if s.data ? 'cards' then
    if pick is null then
      -- Campo/Equipamento: cópias iguais; precisa sobrar uma além do slot de Campo e das presas em monstros
      if _inst_count(s.data, p_card) - (case when s.data ->> 'field' = p_card then 1 else 0 end) - _gear_used(s.data, p_card) < 1 then
        raise exception 'no_spare_copy';
      end if;
      select c.key into pick from jsonb_each(s.data -> 'cards') c
        where c.value ->> 'id' = p_card and not _uid_locked(s.data, c.key) and coalesce((c.value ->> 'star')::integer, 1) = 1
        order by c.key desc limit 1;
      if pick is null then raise exception 'no_spare_copy'; end if;
    else
      inst := s.data -> 'cards' -> pick;
      if inst is null or inst ->> 'id' <> p_card then raise exception 'no_spare_copy'; end if;
      if _uid_locked(s.data, pick) then raise exception 'no_spare_copy'; end if;
      if s.data ->> 'field' = p_card and _inst_count(s.data, p_card) - _gear_used(s.data, p_card) < 2 then raise exception 'no_spare_copy'; end if;
      if _inst_count(s.data, p_card) - _gear_used(s.data, p_card) < 1 then raise exception 'no_spare_copy'; end if;
    end if;
    inst := s.data -> 'cards' -> pick;
    st := greatest(1, least(6, coalesce((inst ->> 'star')::integer, 1)));
    fo := coalesce((inst ->> 'foil')::boolean, false);
    update saves set data = _take_inst(s.data, pick), rev = s.rev + 1, updated_at = now() where user_id = uid;
  else
    -- save antigo (contagens)
    qty := _qty(s.data, p_card);
    if qty - _locked(s.data, p_card) < 1 then raise exception 'no_spare_copy'; end if;
    update saves set data = _set_qty(s.data, p_card, qty - 1), rev = s.rev + 1, updated_at = now() where user_id = uid;
  end if;
  insert into listings (seller, card_id, price, star, foil) values (uid, p_card, p_price, st, fo) returning id into new_id;
  return jsonb_build_object('rev', s.rev + 1, 'listing_id', new_id, 'uid', pick, 'star', st, 'foil', fo);
end $$;

-- ---------- Mercado: cancelar (a cópia volta, com a mesma estrela/foil) ----------
create or replace function public.cancel_listing(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  l record;
  s record;
  nu text;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into l from listings where id = p_id and seller = uid for update;
  if not found or l.status <> 'open' then raise exception 'listing_closed'; end if;
  select * into s from saves where user_id = uid for update;
  update listings set status = 'cancelled', closed_at = now() where id = p_id;
  if s.data ? 'cards' then
    nu := _new_uid(s.data, 'c', p_id);
    update saves set data = _give_inst(s.data, nu, l.card_id, l.star, l.foil), rev = s.rev + 1, updated_at = now() where user_id = uid;
  else
    update saves set data = _set_qty(s.data, l.card_id, _qty(s.data, l.card_id) + 1), rev = s.rev + 1, updated_at = now() where user_id = uid;
  end if;
  return jsonb_build_object('rev', s.rev + 1, 'card_id', l.card_id, 'uid', nu, 'star', l.star, 'foil', l.foil);
end $$;

-- ---------- Mercado: comprar ----------
create or replace function public.buy_listing(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  l record;
  s record;
  buyer_name text;
  d jsonb;
  nu text;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into l from listings where id = p_id for update;
  if not found or l.status <> 'open' then raise exception 'listing_closed'; end if;
  if l.seller = uid then raise exception 'own_listing'; end if;
  select * into s from saves where user_id = uid for update;
  if not found then raise exception 'no_save'; end if;
  if _dp(s.data) < l.price then raise exception 'not_enough_dp'; end if;
  d := jsonb_set(s.data, '{dp}', to_jsonb(_dp(s.data) - l.price));
  if d ? 'cards' then
    nu := _new_uid(d, 'b', p_id);
    d := _give_inst(d, nu, l.card_id, l.star, l.foil);
  else
    d := _set_qty(d, l.card_id, _qty(d, l.card_id) + 1);
  end if;
  update saves set data = d, rev = s.rev + 1, updated_at = now() where user_id = uid;
  update listings set status = 'sold', buyer = uid, closed_at = now() where id = p_id;
  select username into buyer_name from profiles where id = uid;
  insert into inbox (user_id, listing_id, card_id, dp, from_name) values (l.seller, l.id, l.card_id, l.price, buyer_name);
  return jsonb_build_object('rev', s.rev + 1, 'card_id', l.card_id, 'price', l.price, 'uid', nu, 'star', l.star, 'foil', l.foil);
end $$;

-- ---------- Caixa de entrada: receber o DP das vendas ----------
create or replace function public.claim_inbox() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  s record;
  total integer;
  items jsonb;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into s from saves where user_id = uid for update;
  if not found then return jsonb_build_object('rev', 0, 'dp', 0, 'items', '[]'::jsonb); end if;
  select coalesce(sum(dp), 0), coalesce(jsonb_agg(jsonb_build_object('card_id', card_id, 'dp', dp, 'from', from_name) order by id), '[]'::jsonb)
    into total, items
    from inbox where user_id = uid and not claimed;
  if total = 0 and jsonb_array_length(items) = 0 then
    return jsonb_build_object('rev', s.rev, 'dp', 0, 'items', items);
  end if;
  update inbox set claimed = true where user_id = uid and not claimed;
  update saves set data = jsonb_set(s.data, '{dp}', to_jsonb(_dp(s.data) + total)), rev = s.rev + 1, updated_at = now() where user_id = uid;
  return jsonb_build_object('rev', s.rev + 1, 'dp', total, 'items', items);
end $$;

-- ---------- Permissões: só jogadores logados chamam as funções ----------
revoke all on function public.pull_save() from public, anon;
revoke all on function public.push_save(jsonb, bigint, boolean) from public, anon;
revoke all on function public.create_listing(text, integer, text) from public, anon;
revoke all on function public.cancel_listing(bigint) from public, anon;
revoke all on function public.buy_listing(bigint) from public, anon;
revoke all on function public.claim_inbox() from public, anon;
revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.pull_save() to authenticated;
grant execute on function public.push_save(jsonb, bigint, boolean) to authenticated;
grant execute on function public.create_listing(text, integer, text) to authenticated;
grant execute on function public.cancel_listing(bigint) to authenticated;
grant execute on function public.buy_listing(bigint) to authenticated;
grant execute on function public.claim_inbox() to authenticated;
