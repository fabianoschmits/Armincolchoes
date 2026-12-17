-- Auditoria 2026-12-17: telefone de vendedor fora do acesso anonimo.
-- O checkout novo usa /api/sellers (servidor, service_role via
-- seller_directory_server); a funcao antiga nao e mais necessaria.
revoke execute on function public.seller_directory() from anon, authenticated, public;
