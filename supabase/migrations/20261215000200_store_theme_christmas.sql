-- Tema de Natal sobreposto ao tema ativo, ligavel pelo administrador.
-- Nao substitui theme/theme_background: decora por cima dos dois temas base.
-- Padrao desligado; o visual so muda quando o admin ligar em Configuracoes.
begin;
alter table public.store_settings
 add column if not exists theme_christmas boolean not null default false;

create or replace view public.store_settings_public
 with(security_invoker=false,security_barrier=true) as
 select phone,address,hours,commercial_terms,max_installments,surcharge_notice,
        pickup_info,delivery_info,theme,theme_background,theme_christmas
 from public.store_settings where id;
revoke all on public.store_settings_public from public,anon,authenticated;
grant select on public.store_settings_public to anon,authenticated;

create or replace function public.admin_save_store_settings(p_settings jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_row public.store_settings%rowtype;
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501';end if;
 if jsonb_typeof(p_settings) is distinct from 'object' or octet_length(p_settings::text)>32000
  or exists(select 1 from jsonb_object_keys(p_settings) k where k not in('phone','address','hours','commercial_terms','max_installments','surcharge_notice','pickup_info','delivery_info','theme','theme_background','theme_christmas')) then
  raise exception 'Configuracao invalida' using errcode='22023';end if;
 if p_settings ? 'theme_christmas' and jsonb_typeof(p_settings->'theme_christmas') is distinct from 'boolean' then
  raise exception 'Tema de Natal invalido' using errcode='22023';end if;
 select * into v_row from public.store_settings where id for update;
 v_row:=jsonb_populate_record(v_row,p_settings);
 if v_row.theme not in ('atual','azul-posts') then
  raise exception 'Tema invalido' using errcode='22023';end if;
 if v_row.theme_background not in ('fixo','variando') then
  raise exception 'Fundo invalido' using errcode='22023';end if;
 update public.store_settings set phone=nullif(v_row.phone,''),address=nullif(btrim(v_row.address),''),hours=nullif(btrim(v_row.hours),''),
  commercial_terms=nullif(btrim(v_row.commercial_terms),''),max_installments=v_row.max_installments,surcharge_notice=nullif(btrim(v_row.surcharge_notice),''),
  pickup_info=nullif(btrim(v_row.pickup_info),''),delivery_info=nullif(btrim(v_row.delivery_info),''),
  theme=v_row.theme,theme_background=v_row.theme_background,theme_christmas=v_row.theme_christmas,
  updated_by=auth.uid() where id returning * into v_row;
 return to_jsonb(v_row)-array['updated_by'];
end $$;
revoke all on function public.admin_save_store_settings(jsonb) from public,anon,authenticated;
grant execute on function public.admin_save_store_settings(jsonb) to authenticated;
commit;
