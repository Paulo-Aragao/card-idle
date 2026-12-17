-- Reset total dos dados de jogo (rodar no SQL Editor do Supabase).
-- Use quando uma atualização quebrar a compatibilidade do save (ex.: monstros Ritual que só existem no duelo,
-- Equipamentos que viraram de inventário). Mantém as CONTAS (auth.users / profiles); apaga progresso e Mercado.
-- Depois disso cada jogador começa do zero (o cliente cria o save na próxima sincronização).
-- Lembre: o save local também existe no navegador (Configurações → Exportar/Importar, ou limpar o localStorage
-- `sacred_cards_idle_save_v1`); se o jogador entrar com o save antigo do aparelho, ele é re-sanitizado pelo cliente.

begin;
delete from public.inbox;
delete from public.listings;
delete from public.saves;
commit;

-- Só o Mercado (mantém os saves):
-- delete from public.inbox; delete from public.listings;
-- Só os saves de UMA conta:
-- delete from public.saves where user_id = (select id from public.profiles where username = 'nome_do_jogador');
