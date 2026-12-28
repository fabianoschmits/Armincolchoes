-- Excluir colaborador so de feedback (2026-12-28, pedido do Fabiano).
-- Editar ja era aceito por admin_save_feedback_person (atualiza pelo id)
-- e desativar/reativar ja existia. Faltava excluir: somente admin.
-- Excluir o perfil NAO apaga as avaliacoes recebidas: nome e funcao ja
-- ficam gravados em customer_feedback no dia da avaliacao, e o vinculo
-- profile_id vira null (on delete set null). Para isso a trava de
-- coerencia passa a aceitar person_kind='profile' sem profile_id
-- (historico de perfil excluido); o envio publico continua exigindo
-- pessoa existente e ativa em submit_customer_feedback.
begin;

alter table public.customer_feedback
  drop constraint customer_feedback_check;
alter table public.customer_feedback
  add constraint customer_feedback_check
  check ((person_kind is null and staff_user_id is null and profile_id is null)
      or (person_kind='staff' and staff_user_id is not null and profile_id is null)
      or (person_kind='profile' and staff_user_id is null));

create function public.admin_delete_feedback_person(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_row public.feedback_people;
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_id is null then raise exception 'Perfil invalido' using errcode='22023'; end if;
  delete from public.feedback_people where id=p_id returning * into v_row;
  if not found then raise exception 'Perfil nao encontrado' using errcode='22023'; end if;
  return to_jsonb(v_row);
end $$;
revoke all on function public.admin_delete_feedback_person(uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_feedback_person(uuid) to authenticated;

insert into supabase_migrations.schema_migrations(version,name)
values ('20261228000300','feedback_excluir_colaborador')
on conflict (version) do nothing;

commit;
