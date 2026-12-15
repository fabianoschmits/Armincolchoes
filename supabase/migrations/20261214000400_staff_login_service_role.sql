-- Login do painel (/api/staff-login) usa a service_role para ler a equipe
-- ativa e resolver nome -> e-mail. As tabelas publicas foram criadas com
-- default privileges restritos e a service_role ficou sem SELECT, entao a
-- leitura falhava com 42501 e o login retornava erro generico (NETWORK)
-- para qualquer usuario, mesmo com nome e senha corretos.
-- Concede somente a leitura da tabela staff, que e o minimo necessario.
begin;

grant select on public.staff to service_role;

-- Grafia do nome da vendedora estava cadastrada sem o "u" ("Cladia Fischer"),
-- entao a resolucao nome -> e-mail nunca encontrava a conta pelo nome certo
-- confirmado pelo Fabiano: Claudia Fischer.
update auth.users u
set raw_user_meta_data = jsonb_set(coalesce(u.raw_user_meta_data, '{}'::jsonb), '{full_name}', '"Claudia Fischer"')
from public.staff s
where s.user_id = u.id and s.role = 'seller'
  and u.raw_user_meta_data->>'full_name' = 'Cladia Fischer';

commit;
