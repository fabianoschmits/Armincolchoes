-- Commercial labels are managed without orphaning saved or reviewed revisions.
begin;
alter table public.brands add column description text;

create function public.validate_catalog_label() returns trigger
language plpgsql set search_path='' as $$
begin
 new.name:=btrim(new.name);
 if new.name is null or length(new.name) not between 1 and 120 or new.name~'[[:cntrl:]]' then
  raise exception 'Nome invalido' using errcode='22023';
 end if;
 if length(coalesce(new.description,''))>2000 then raise exception 'Descricao muito longa' using errcode='22023';end if;
 if tg_table_name='brands' then
  if new.website is not null then
   new.website:=nullif(btrim(new.website),'');
   if new.website is not null and(new.website!~'^https://[A-Za-z0-9][^[:space:]<>"\\]*$' or length(new.website)>2048 or new.website~'^https://[^/]*@') then
    raise exception 'Site invalido: utilize HTTPS' using errcode='22023';end if;
  end if;
  if new.logo_url is not null then
   new.logo_url:=nullif(btrim(new.logo_url),'');
   if new.logo_url is not null and(length(new.logo_url)>2048 or not(new.logo_url~'^https://[A-Za-z0-9][^[:space:]<>"\\]*$' or new.logo_url~'^/marcas/[A-Za-z0-9_.-]+$') or new.logo_url~'^https://[^/]*@') then
    raise exception 'Logotipo invalido' using errcode='22023';end if;
  end if;
 end if;
 return new;
end $$;
revoke all on function public.validate_catalog_label() from public,anon,authenticated;
create trigger brands_validate before insert or update on public.brands for each row execute function public.validate_catalog_label();
create trigger categories_validate before insert or update on public.categories for each row execute function public.validate_catalog_label();
create unique index brands_normalized_name_idx on public.brands(lower(btrim(name)));
create unique index categories_normalized_name_idx on public.categories(lower(btrim(name)));

-- Preserve every existing classification, including a saved draft's label.
insert into public.categories(name)
 select distinct category from(
  select category from public.products union select published_snapshot->'product'->>'category' from public.products
 ) x where nullif(btrim(category),'') is not null
 and not exists(select 1 from public.categories c where lower(btrim(c.name))=lower(btrim(x.category)))
 on conflict do nothing;

create function public.protect_referenced_category() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.products p where p.category=old.name or p.published_snapshot->'product'->>'category'=old.name) then
  raise exception 'Categoria utilizada por anuncio salvo ou publicado' using errcode='23503';end if;
 return old;
end $$;
revoke all on function public.protect_referenced_category() from public,anon,authenticated;
create trigger protect_referenced_category before delete on public.categories for each row execute function public.protect_referenced_category();

create function public.rename_catalog_category() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if old.name is distinct from new.name then
  -- The entire rename is atomic; image versions remain intact because photos did not change.
  update public.products set category=case when category=old.name then new.name else category end,
   published_snapshot=case when published_snapshot->'product'->>'category'=old.name then jsonb_set(published_snapshot,'{product,category}',to_jsonb(new.name)) else published_snapshot end
   where category=old.name or published_snapshot->'product'->>'category'=old.name;
 end if;
 return new;
end $$;
revoke all on function public.rename_catalog_category() from public,anon,authenticated;
create trigger categories_rename after update of name on public.categories for each row execute function public.rename_catalog_category();

create function public.validate_product_classification() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.brand_id is not null and not exists(select 1 from public.brands where id=new.brand_id) then
  raise exception 'Marca inexistente' using errcode='22023';end if;
 perform 1 from public.categories where name=new.category for share;
 if not found then raise exception 'Categoria inexistente' using errcode='22023';end if;
 return new;
end $$;
revoke all on function public.validate_product_classification() from public,anon,authenticated;
create trigger products_classification before insert or update of brand_id,category on public.products
 for each row execute function public.validate_product_classification();

create function public.staff_save_brand(p_brand jsonb) returns public.brands
language plpgsql security definer set search_path='' as $$
declare v_row public.brands%rowtype;
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
 if jsonb_typeof(p_brand) is distinct from 'object' or octet_length(p_brand::text)>16000 or exists(select 1 from jsonb_object_keys(p_brand) k where k not in('id','name','description','website','logo_url','active')) then
  raise exception 'Marca invalida' using errcode='22023';end if;
 if nullif(p_brand->>'id','') is null then
  insert into public.brands(name,description,website,logo_url,active) values(p_brand->>'name',p_brand->>'description',p_brand->>'website',p_brand->>'logo_url',coalesce((p_brand->>'active')::boolean,true)) returning * into v_row;
 else
  select * into v_row from public.brands where id=(p_brand->>'id')::bigint for update;
  if not found then raise exception 'Marca inexistente' using errcode='22023';end if;
  v_row:=jsonb_populate_record(v_row,p_brand);
  update public.brands set name=v_row.name,description=v_row.description,website=v_row.website,logo_url=v_row.logo_url,active=v_row.active where id=v_row.id returning * into v_row;
 end if;
 return v_row;
end $$;
create function public.staff_delete_brand(p_id bigint) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
 delete from public.brands where id=p_id;
 if not found then raise exception 'Marca inexistente' using errcode='22023';end if;
end $$;
create function public.staff_save_category(p_category jsonb) returns public.categories
language plpgsql security definer set search_path='' as $$
declare v_row public.categories%rowtype;
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
 if jsonb_typeof(p_category) is distinct from 'object' or octet_length(p_category::text)>16000 or exists(select 1 from jsonb_object_keys(p_category) k where k not in('id','name','description','active')) then
  raise exception 'Categoria invalida' using errcode='22023';end if;
 if nullif(p_category->>'id','') is null then
  insert into public.categories(name,description,active) values(p_category->>'name',p_category->>'description',coalesce((p_category->>'active')::boolean,true)) returning * into v_row;
 else
  select * into v_row from public.categories where id=(p_category->>'id')::bigint for update;
  if not found then raise exception 'Categoria inexistente' using errcode='22023';end if;
  v_row:=jsonb_populate_record(v_row,p_category);
  update public.categories set name=v_row.name,description=v_row.description,active=v_row.active where id=v_row.id returning * into v_row;
 end if;
 return v_row;
end $$;
create function public.staff_delete_category(p_id bigint) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501';end if;
 delete from public.categories where id=p_id;
 if not found then raise exception 'Categoria inexistente' using errcode='22023';end if;
end $$;
revoke all on function public.staff_save_brand(jsonb),public.staff_delete_brand(bigint),public.staff_save_category(jsonb),public.staff_delete_category(bigint) from public,anon,authenticated;
grant execute on function public.staff_save_brand(jsonb),public.staff_delete_brand(bigint),public.staff_save_category(jsonb),public.staff_delete_category(bigint) to authenticated;
-- Writes use the reviewed RPCs; RLS remains an independent read boundary.
revoke insert,update,delete on public.brands,public.categories from authenticated;
commit;
