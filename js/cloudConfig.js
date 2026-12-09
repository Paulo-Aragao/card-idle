/**
 * Supabase do Sacred Cards Idle. A chave `anon`/`publishable` é PÚBLICA por design
 * (vai para o navegador de todo jogador); quem protege os dados é o RLS em supabase/schema.sql.
 * NUNCA coloque aqui a `service_role`/`secret`.
 */
export const CLOUD = {
  url: "https://qgrqwmhoavdwzjhidetx.supabase.co",
  key: "sb_publishable_BhZvGDssZ6MMkC2E5FSu3A_z3BhHUoc",
  // contas só com nome de usuário: o Supabase exige e-mail, então geramos um interno (nunca recebe mensagens)
  emailDomain: "players.cardidle.app",
};

export const cloudConfigured = () => Boolean(CLOUD.url && CLOUD.key);
