-- Public commercial facts; staff may consult, only administrators may change them.
begin;
create table public.delivery_regions(
 id uuid primary key default gen_random_uuid(),municipality text not null,ibge_code text,
 urban_price numeric(12,2),rural_price numeric(12,2),active boolean not null default true,
 confirmed boolean not null default false,notes text,position integer not null default 0,
 updated_at timestamptz not null default clock_timestamp(),updated_by uuid references auth.users(id) on delete set null,
 check(length(btrim(municipality)) between 1 and 120),check(ibge_code is null or ibge_code~'^[0-9]{7}$'),
 check(urban_price is null or urban_price between 0 and 999999.99),check(rural_price is null or rural_price between 0 and 999999.99),
 check(length(coalesce(notes,''))<=2000),check(position between 0 and 10000)
);
create unique index delivery_regions_name_idx on public.delivery_regions(lower(btrim(municipality)));
alter table public.delivery_regions enable row level security;
revoke all on public.delivery_regions from public,anon,authenticated;
grant select on public.delivery_regions to authenticated;
create policy delivery_regions_staff_read on public.delivery_regions for select to authenticated using(public.is_staff());
create trigger delivery_regions_updated before update on public.delivery_regions for each row execute function public.set_updated_at();

insert into public.delivery_regions(municipality,urban_price,rural_price,confirmed,position) values
 ('Venâncio Aires',60,85,true,1),('Mato Leitão',85,110,false,2),('Passo do Sobrado',100,125,false,3),
 ('Santa Clara do Sul',110,135,false,4),('Cruzeiro do Sul',110,135,false,5),('Santa Cruz do Sul',120,145,false,6),
 ('Vale Verde',120,145,false,7),('Lajeado',120,145,false,8),('Arroio do Meio',140,165,false,9),
 ('Estrela',140,165,false,10),('Vera Cruz',140,165,false,11),('Bom Retiro do Sul',150,175,false,12),('Sério',150,175,false,13);

create view public.delivery_regions_public with(security_invoker=false,security_barrier=true) as
 select id,municipality,ibge_code,urban_price,rural_price,active,confirmed,notes,position,updated_at
 from public.delivery_regions where active;
revoke all on public.delivery_regions_public from public,anon,authenticated;
grant select on public.delivery_regions_public to anon,authenticated;

create table public.store_settings(
 id boolean primary key default true check(id),phone text,address text,hours text,commercial_terms text,
 max_installments integer not null default 12 check(max_installments between 1 and 12),surcharge_notice text,pickup_info text,delivery_info text,
 updated_at timestamptz not null default clock_timestamp(),updated_by uuid references auth.users(id) on delete set null,
 check(phone is null or phone~'^55[1-9][1-9]([2-5][0-9]{7}|9[0-9]{8})$'),
 check(length(coalesce(address,''))<=1000),check(length(coalesce(hours,''))<=1000),
 check(length(coalesce(commercial_terms,''))<=4000),check(length(coalesce(surcharge_notice,''))<=1000),
 check(length(coalesce(pickup_info,''))<=2000),check(length(coalesce(delivery_info,''))<=2000)
);
alter table public.store_settings enable row level security;
revoke all on public.store_settings from public,anon,authenticated;
grant select on public.store_settings to authenticated;
create policy store_settings_admin_read on public.store_settings for select to authenticated using(public.is_admin());
create trigger store_settings_updated before update on public.store_settings for each row execute function public.set_updated_at();
-- These values already appear in the current storefront. Unknown opening hours stay empty.
insert into public.store_settings(id,phone,address,hours,commercial_terms,max_installments,surcharge_notice,pickup_info,delivery_info)
 values(true,'555137411802','Rua Osvaldo Aranha, 555 — Centro, Venâncio Aires, RS.',null,null,12,
 'Acima de 6x pode haver acréscimo. Confirmar valor e parcelas com o vendedor.',
 'Retirada na loja sem cobrança de frete.',
 'Valores de frete sujeitos a alterações. Confirme o frete final e o prazo com o vendedor.');
create view public.store_settings_public with(security_invoker=false,security_barrier=true) as
 select phone,address,hours,commercial_terms,max_installments,surcharge_notice,pickup_info,delivery_info from public.store_settings where id;
revoke all on public.store_settings_public from public,anon,authenticated;
grant select on public.store_settings_public to anon,authenticated;

create function public.admin_save_delivery_region(p_region jsonb) returns public.delivery_regions
language plpgsql security definer set search_path='' as $$
declare v_row public.delivery_regions%rowtype;v_id uuid;
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501';end if;
 if jsonb_typeof(p_region) is distinct from 'object' or octet_length(p_region::text)>16000
  or exists(select 1 from jsonb_object_keys(p_region) k where k not in('id','municipality','ibge_code','urban_price','rural_price','active','confirmed','notes','position')) then
  raise exception 'Regiao invalida' using errcode='22023';end if;
 v_id:=nullif(p_region->>'id','')::uuid;
 if v_id is null then
  v_row:=jsonb_populate_record(null::public.delivery_regions,p_region);
  insert into public.delivery_regions(municipality,ibge_code,urban_price,rural_price,active,confirmed,notes,position,updated_by)
   values(btrim(v_row.municipality),nullif(v_row.ibge_code,''),v_row.urban_price,v_row.rural_price,coalesce(v_row.active,true),coalesce(v_row.confirmed,false),v_row.notes,coalesce(v_row.position,0),auth.uid()) returning * into v_row;
 else
  select * into v_row from public.delivery_regions where id=v_id for update;
  if not found then raise exception 'Regiao inexistente' using errcode='22023';end if;
  v_row:=jsonb_populate_record(v_row,p_region);
  update public.delivery_regions set municipality=btrim(v_row.municipality),ibge_code=nullif(v_row.ibge_code,''),urban_price=v_row.urban_price,rural_price=v_row.rural_price,
   active=v_row.active,confirmed=v_row.confirmed,notes=v_row.notes,position=v_row.position,updated_by=auth.uid() where id=v_id returning * into v_row;
 end if;
 if v_row.municipality~'[[:cntrl:]]' then raise exception 'Cidade invalida' using errcode='22023';end if;
 return v_row;
end $$;
create function public.admin_save_store_settings(p_settings jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_row public.store_settings%rowtype;
begin
 if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501';end if;
 if jsonb_typeof(p_settings) is distinct from 'object' or octet_length(p_settings::text)>32000
  or exists(select 1 from jsonb_object_keys(p_settings) k where k not in('phone','address','hours','commercial_terms','max_installments','surcharge_notice','pickup_info','delivery_info')) then
  raise exception 'Configuracao invalida' using errcode='22023';end if;
 select * into v_row from public.store_settings where id for update;
 v_row:=jsonb_populate_record(v_row,p_settings);
 update public.store_settings set phone=nullif(v_row.phone,''),address=nullif(btrim(v_row.address),''),hours=nullif(btrim(v_row.hours),''),
  commercial_terms=nullif(btrim(v_row.commercial_terms),''),max_installments=v_row.max_installments,surcharge_notice=nullif(btrim(v_row.surcharge_notice),''),
  pickup_info=nullif(btrim(v_row.pickup_info),''),delivery_info=nullif(btrim(v_row.delivery_info),''),updated_by=auth.uid() where id returning * into v_row;
 return to_jsonb(v_row)-array['updated_by'];
end $$;
revoke all on function public.admin_save_delivery_region(jsonb),public.admin_save_store_settings(jsonb) from public,anon,authenticated;
grant execute on function public.admin_save_delivery_region(jsonb),public.admin_save_store_settings(jsonb) to authenticated;
commit;
