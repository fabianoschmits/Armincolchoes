-- Tema comemorativo sobreposto extensivel: 'nenhum' (padrao, sem decoracao)
-- ou 'natal'. Fica por cima de qualquer tema principal (padrao ou azul) e
-- novas comemoracoes entram como novos valores. theme_christmas e mantido
-- sincronizado para compatibilidade com versoes anteriores do site.
begin;
alter table public.store_settings
 add column if not exists theme_celebration text not null default 'nenhum';
update public.store_settings
 set theme_celebration=case when theme_christmas then 'natal' else 'nenhum' end;
alter table public.store_settings
 drop constraint if exists store_settings_theme_celebration_check;
alter table public.store_settings
 add constraint store_settings_theme_celebration_check
 check(theme_celebration in ('nenhum','natal'));

create or replace view public.store_settings_public
 with(security_invoker=false,security_barrier=true) as
 select phone,address,hours,commercial_terms,max_installments,surcharge_notice,
        pickup_info,delivery_info,theme,theme_background,theme_christmas,
        theme_celebration
 from public.store_settings where id;
revoke all on public.store_settings_public from public,anon,authenticated;
grant select on public.store_settings_public to anon,authenticated;

create or replace function public.admin_save_store_settings(p_settings jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_row public.store_settings%rowtype;
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501';end if;
 if jsonb_typeof(p_settings) is distinct from 'object' or octet_length(p_settings::text)>32000
  or exists(select 1 from jsonb_object_keys(p_settings) k where k not in('phone','address','hours','commercial_terms','max_installments','surcharge_notice','pickup_info','delivery_info','theme','theme_background','theme_christmas','theme_celebration')) then
  raise exception 'Configuracao invalida' using errcode='22023';end if;
 if p_settings ? 'theme_christmas' and jsonb_typeof(p_settings->'theme_christmas') is distinct from 'boolean' then
  raise exception 'Tema comemorativo invalido' using errcode='22023';end if;
 select * into v_row from public.store_settings where id for update;
 v_row:=jsonb_populate_record(v_row,p_settings);
 -- theme_celebration manda; theme_christmas legado so vale se ele nao veio.
 if not (p_settings ? 'theme_celebration') and (p_settings ? 'theme_christmas') then
  v_row.theme_celebration:=case when v_row.theme_christmas then 'natal' else 'nenhum' end;
 end if;
 if v_row.theme not in ('atual','azul-posts') then
  raise exception 'Tema invalido' using errcode='22023';end if;
 if v_row.theme_background not in ('fixo','variando') then
  raise exception 'Fundo invalido' using errcode='22023';end if;
 if v_row.theme_celebration not in ('nenhum','natal') then
  raise exception 'Tema comemorativo invalido' using errcode='22023';end if;
 v_row.theme_christmas:=(v_row.theme_celebration='natal');
 update public.store_settings set phone=nullif(v_row.phone,''),address=nullif(btrim(v_row.address),''),hours=nullif(btrim(v_row.hours),''),
  commercial_terms=nullif(btrim(v_row.commercial_terms),''),max_installments=v_row.max_installments,surcharge_notice=nullif(btrim(v_row.surcharge_notice),''),
  pickup_info=nullif(btrim(v_row.pickup_info),''),delivery_info=nullif(btrim(v_row.delivery_info),''),
  theme=v_row.theme,theme_background=v_row.theme_background,theme_christmas=v_row.theme_christmas,
  theme_celebration=v_row.theme_celebration,
  updated_by=auth.uid() where id returning * into v_row;
 return to_jsonb(v_row)-array['updated_by'];
end $$;
revoke all on function public.admin_save_store_settings(jsonb) from public,anon,authenticated;
grant execute on function public.admin_save_store_settings(jsonb) to authenticated;
commit;
