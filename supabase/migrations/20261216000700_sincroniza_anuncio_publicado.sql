-- Anuncio ja anunciado: salvar no painel atualiza a loja na hora.
-- Antes, "Salvar rascunho" gravava product_images mas o publico lia
-- published_snapshot->'images', entao foto removida continuava na pagina
-- principal ate um "Revisar e publicar" separado.
begin;

create or replace function public.staff_save_listing(p_product jsonb,p_images jsonb,p_expected_updated_at timestamptz,p_stock integer,p_publish boolean default false)
 returns public.products language plpgsql security definer set search_path='' as $$
declare v_saved public.products%rowtype;v_category text;v_publish boolean;
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
 -- Ja anunciado publica junto com o salvamento; rascunho/pausado nao.
 select p_publish or coalesce((select p.listing_state='announced' and p.deleted_at is null
   from public.products p where p.id=p_product->>'id'),false) into v_publish;
 -- Preserve the established carousel-before-product lock order, including an empty carousel.
 if v_publish then
  perform pg_catalog.pg_advisory_xact_lock(831093,2);
  select coalesce(p_product->>'category',p.category,'Colchões') into v_category
   from (select 1) x left join public.products p on p.id=p_product->>'id';
  perform 1 from public.categories where name=v_category and active for share;
  if not found then raise exception 'Categoria inativa ou inexistente' using errcode='22023';end if;
 end if;
 v_saved:=public.staff_save_listing_reviewed_base(p_product,p_images,p_expected_updated_at,p_stock,v_publish);
 if v_publish then
  update public.products set listing_state='announced' where id=v_saved.id returning * into v_saved;
  perform public.staff_sync_carousel_highlight(v_saved.id,v_saved.draft_carousel_position);
 end if;
 return v_saved;
end $$;

-- Sincroniza galerias ja divergentes: publico = galeria do painel.
update public.products p
set published_snapshot=jsonb_set(
      jsonb_set(p.published_snapshot,'{images}',coalesce((
        select jsonb_agg(i.url order by i.position)
        from public.product_images i where i.product_id=p.id),'[]'::jsonb)),
      '{version}',to_jsonb(gen_random_uuid()::text)),
    published_at=clock_timestamp()
where p.listing_state='announced' and p.deleted_at is null
  and p.published_snapshot is not null
  and coalesce((select jsonb_agg(i.url order by i.position)
        from public.product_images i where i.product_id=p.id),'[]'::jsonb)
      is distinct from coalesce(p.published_snapshot->'images','[]'::jsonb);

commit;
