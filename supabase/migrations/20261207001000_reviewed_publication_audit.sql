-- Compare publication against the previous public revision, including price and photos.
begin;
create or replace function public.staff_save_listing(p_product jsonb,p_images jsonb,p_expected_updated_at timestamptz,p_stock integer,p_publish boolean default false)
 returns public.products language plpgsql security definer set search_path='' as $$
declare v_saved public.products%rowtype; v_before jsonb;v_expected timestamptz:=p_expected_updated_at;
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
 if p_stock is null or p_stock<0 or p_stock>1000000 or p_publish is null then raise exception 'Estoque invalido' using errcode='22023';end if;
 select * into v_saved from public.products where id=p_product->>'id' for update;
 if found and p_stock=0 and v_saved.stock>0 and(p_product->'price' is null or p_product->'price'='null'::jsonb) then
  if v_expected is null or v_expected<>v_saved.updated_at then raise exception 'Conflito de versao' using errcode='40001';end if;
  perform public.adjust_stock(v_saved.id,-v_saved.stock,'Zerado pelo editor',null);
  select updated_at into v_expected from public.products where id=v_saved.id;
 end if;
 v_saved:=public.admin_save_product(p_product,p_images,v_expected);
 if p_stock<>v_saved.stock then
  perform public.adjust_stock(v_saved.id,p_stock-v_saved.stock,'Ajuste de estoque no editor',v_saved.price);
 end if;
 if p_publish then
  select * into v_saved from public.products where id=v_saved.id;
  if v_saved.price is null or v_saved.brand_id is null or length(btrim(v_saved.name))=0 or jsonb_array_length(p_images)=0
   then raise exception 'Informe nome, marca, preco e ao menos uma foto' using errcode='22023';end if;
  if not exists(select 1 from public.brands where id=v_saved.brand_id and active) then raise exception 'Marca inativa' using errcode='22023';end if;
  v_before:=v_saved.published_snapshot;
  update public.products set status='published' where id=v_saved.id;
  update public.products set published_snapshot=public.staff_product_state(v_saved.id)||jsonb_build_object('version',gen_random_uuid()),published_at=clock_timestamp()
   where id=v_saved.id returning * into v_saved;
  perform public.staff_log_product('publish',v_saved.id,v_before,public.staff_product_state(v_saved.id),jsonb_build_object('publication_version',v_saved.published_snapshot->>'version'));
 end if;
 select * into v_saved from public.products where id=v_saved.id;
 return v_saved;
end $$;
commit;
