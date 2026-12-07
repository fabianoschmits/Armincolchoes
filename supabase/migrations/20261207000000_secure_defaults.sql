-- Projeto dedicado: retirar acesso automatico antes de criar as tabelas.
-- Nao altera grants de objetos existentes, nem dados ou arquivos do snapshot.
begin;

alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from public, anon, authenticated;

-- EXECUTE para PUBLIC e um default global do PostgreSQL. Um REVOKE limitado
-- ao schema nao o remove: retirar tambem esse default global do criador.
alter default privileges for role postgres
  revoke execute on functions from public;

commit;
