-- TV: opcao "Todos os produtos do site" (todos os produtos disponiveis
-- com foto, em ordem aleatoria), alem de conjuntos e selecionados.
begin;
alter table public.store_settings
 drop constraint if exists store_settings_tv_mode_check;
alter table public.store_settings
 add constraint store_settings_tv_mode_check
 check(tv_mode in ('todos','todos-produtos','selecionados'));
create or replace function public.admin_save_store_settings(p_settings jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_row public.store_settings%rowtype;
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501';end if;
 if jsonb_typeof(p_settings) is distinct from 'object' or octet_length(p_settings::text)>64000
  or exists(select 1 from jsonb_object_keys(p_settings) k where k not in('phone','address','hours','commercial_terms','max_installments','surcharge_notice','pickup_info','delivery_info','theme','theme_background','theme_christmas','theme_celebration','tv_mode','tv_product_ids','tv_seconds','tv_theme','tv_celebration','tv_messages','tv_message_seconds','tv_message_every')) then
  raise exception 'Configuracao invalida' using errcode='22023';end if;
 if p_settings ? 'theme_christmas' and jsonb_typeof(p_settings->'theme_christmas') is distinct from 'boolean' then
  raise exception 'Tema comemorativo invalido' using errcode='22023';end if;
 if p_settings ? 'tv_product_ids' and (jsonb_typeof(p_settings->'tv_product_ids') is distinct from 'array'
   or jsonb_array_length(p_settings->'tv_product_ids')>100
   or exists(select 1 from jsonb_array_elements(p_settings->'tv_product_ids') e
             where jsonb_typeof(e) is distinct from 'string' or e#>>'{}' !~ '^[A-Za-z0-9_-]{1,100}$')) then
  raise exception 'Selecao da TV invalida' using errcode='22023';end if;
 if p_settings ? 'tv_messages' and (jsonb_typeof(p_settings->'tv_messages') is distinct from 'array'
   or jsonb_array_length(p_settings->'tv_messages')>30
   or exists(select 1 from jsonb_array_elements(p_settings->'tv_messages') e
             where jsonb_typeof(e) is distinct from 'object'
                or exists(select 1 from jsonb_object_keys(e) k
                          where k not in('eyebrow','title','support','active','celebration'))
                or jsonb_typeof(e->'title') is distinct from 'string'
                or char_length(btrim(e->>'title')) not between 1 and 160
                or (e ? 'eyebrow' and (jsonb_typeof(e->'eyebrow') is distinct from 'string'
                    or char_length(e->>'eyebrow')>60))
                or (e ? 'support' and (jsonb_typeof(e->'support') is distinct from 'string'
                    or char_length(e->>'support')>200))
                or (e ? 'active' and jsonb_typeof(e->'active') is distinct from 'boolean')
                or (e ? 'celebration' and coalesce(e->>'celebration','') not in('sempre','natal')))) then
  raise exception 'Frases da TV invalidas' using errcode='22023';end if;
 select * into v_row from public.store_settings where id for update;
 v_row:=jsonb_populate_record(v_row,p_settings);
 if not (p_settings ? 'theme_celebration') and (p_settings ? 'theme_christmas') then
  v_row.theme_celebration:=case when v_row.theme_christmas then 'natal' else 'nenhum' end;
 end if;
 if v_row.theme not in ('atual','azul-posts') then
  raise exception 'Tema invalido' using errcode='22023';end if;
 if v_row.theme_background not in ('fixo','variando') then
  raise exception 'Fundo invalido' using errcode='22023';end if;
 if v_row.theme_celebration not in ('nenhum','natal') then
  raise exception 'Tema comemorativo invalido' using errcode='22023';end if;
 if v_row.tv_mode not in ('todos','todos-produtos','selecionados') then
  raise exception 'Modo da TV invalido' using errcode='22023';end if;
 if v_row.tv_seconds is null or v_row.tv_seconds<4 or v_row.tv_seconds>60 then
  raise exception 'Tempo da TV invalido' using errcode='22023';end if;
 if v_row.tv_theme not in ('azul','padrao') then
  raise exception 'Tema da TV invalido' using errcode='22023';end if;
 if v_row.tv_celebration not in ('nenhum','natal') then
  raise exception 'Tema comemorativo da TV invalido' using errcode='22023';end if;
 if v_row.tv_message_seconds is null or v_row.tv_message_seconds<3 or v_row.tv_message_seconds>30 then
  raise exception 'Tempo da frase da TV invalido' using errcode='22023';end if;
 if v_row.tv_message_every is null or v_row.tv_message_every<1 or v_row.tv_message_every>30 then
  raise exception 'Frequencia da frase da TV invalida' using errcode='22023';end if;
 v_row.theme_christmas:=(v_row.theme_celebration='natal');
 update public.store_settings set phone=nullif(v_row.phone,''),address=nullif(btrim(v_row.address),''),hours=nullif(btrim(v_row.hours),''),
  commercial_terms=nullif(btrim(v_row.commercial_terms),''),max_installments=v_row.max_installments,surcharge_notice=nullif(btrim(v_row.surcharge_notice),''),
  pickup_info=nullif(btrim(v_row.pickup_info),''),delivery_info=nullif(btrim(v_row.delivery_info),''),
  theme=v_row.theme,theme_background=v_row.theme_background,theme_christmas=v_row.theme_christmas,
  theme_celebration=v_row.theme_celebration,
  tv_mode=v_row.tv_mode,tv_product_ids=coalesce(v_row.tv_product_ids,'[]'::jsonb),tv_seconds=v_row.tv_seconds,tv_theme=v_row.tv_theme,tv_celebration=v_row.tv_celebration,
  tv_messages=coalesce(v_row.tv_messages,'[]'::jsonb),tv_message_seconds=v_row.tv_message_seconds,tv_message_every=v_row.tv_message_every,
  updated_by=auth.uid() where id returning * into v_row;
 return to_jsonb(v_row)-array['updated_by'];
end $$;
revoke all on function public.admin_save_store_settings(jsonb) from public,anon,authenticated;
grant execute on function public.admin_save_store_settings(jsonb) to authenticated;
commit;
