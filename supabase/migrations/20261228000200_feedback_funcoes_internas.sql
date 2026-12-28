-- Funcoes internas de feedback (2026-12-28, pedido do Fabiano):
-- vendedor interno e ajudante interno da loja, separados do vendedor
-- com acesso ao painel ('vendedor') e do ajudante de entregas ('ajudante').
-- Perfis so de feedback ja cadastrados como 'vendedor' eram vendedores
-- internos: passam para 'vendedor_interno'. O valor antigo continua
-- aceito nas travas para nao quebrar avaliacao antiga de vendedor do painel.
begin;

alter table public.feedback_people
  drop constraint feedback_people_role_check;
alter table public.feedback_people
  add constraint feedback_people_role_check
  check (role in ('vendedor','vendedor_interno','motorista','ajudante','ajudante_interno'));

alter table public.customer_feedback
  drop constraint customer_feedback_person_role_check;
alter table public.customer_feedback
  add constraint customer_feedback_person_role_check
  check (person_role in ('vendedor','vendedor_interno','motorista','ajudante','ajudante_interno'));

update public.feedback_people
   set role='vendedor_interno', updated_at=now()
 where role='vendedor';

update public.customer_feedback
   set person_role='vendedor_interno'
 where person_kind='profile' and person_role='vendedor';

create or replace function public.admin_save_feedback_person(p_person jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_row public.feedback_people;
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if jsonb_typeof(p_person) is distinct from 'object'
     or exists(select 1 from jsonb_object_keys(p_person) k where k not in
       ('id','name','role','active','sort_order'))
     or char_length(btrim(coalesce(p_person->>'name',''))) not between 2 and 100
     or coalesce(p_person->>'role','') not in
       ('vendedor','vendedor_interno','motorista','ajudante','ajudante_interno')
     or jsonb_typeof(coalesce(p_person->'active','true'::jsonb)) <> 'boolean'
     or coalesce(p_person->>'sort_order','0') !~ '^[0-9]{1,3}$' then
    raise exception 'Perfil invalido' using errcode='22023';
  end if;
  if coalesce(p_person->>'id','') = '' then
    insert into public.feedback_people(name, role, active, sort_order, created_by)
    values (btrim(p_person->>'name'), p_person->>'role',
            coalesce((p_person->>'active')::boolean, true),
            coalesce((p_person->>'sort_order')::integer, 0), auth.uid())
    returning * into v_row;
  else
    update public.feedback_people
       set name=btrim(p_person->>'name'), role=p_person->>'role',
           active=coalesce((p_person->>'active')::boolean, true),
           sort_order=coalesce((p_person->>'sort_order')::integer, 0),
           updated_at=now()
     where id=(p_person->>'id')::uuid
    returning * into v_row;
    if not found then raise exception 'Perfil nao encontrado' using errcode='22023'; end if;
  end if;
  return to_jsonb(v_row);
end $$;
revoke all on function public.admin_save_feedback_person(jsonb) from public, anon, authenticated;
grant execute on function public.admin_save_feedback_person(jsonb) to authenticated;

insert into supabase_migrations.schema_migrations(version,name)
values ('20261228000200','feedback_funcoes_internas')
on conflict (version) do nothing;

commit;
