-- Exposição explícita dos exemplos, autorizada pelo proprietário para a vitrine.
-- Produtos reais em rascunho, tabelas internas e fotos privadas continuam ocultos.
begin;
create view public.catalog_demo with (security_invoker=false,security_barrier=true) as
select p.id,p.name,b.name as brand,p.category as cat,p.technology as type,p.size,p.comfort,
 p.description,p.features,p.materials,p.density,p.height_cm,p.weight_per_person_kg,p.color,p.warranty,
 (p.stock>0 and p.price is not null) as available,
 case when p.stock>0 then p.price end as price,
 case when p.stock>0 and p.old_price>p.price
   and(p.offer_start is null or p.offer_start<=now())and(p.offer_end is null or p.offer_end>now())
   then p.old_price end as old,
 coalesce((select jsonb_agg(i.url order by i.position) from public.product_images i
   where i.product_id=p.id and(i.url like 'https://%' or i.url ~ '^/catalogo/[A-Za-z0-9_-]+[.]svg$' or i.url='/fallback.svg')),'[]'::jsonb) as images,
 (select i.url from public.product_images i where i.product_id=p.id
   and(i.url like 'https://%' or i.url ~ '^/catalogo/[A-Za-z0-9_-]+[.]svg$' or i.url='/fallback.svg') order by i.position limit 1) as img
from public.products p join public.brands b on b.id=p.brand_id
where p.is_demo and p.status='draft' and p.deleted_at is null and b.active;
revoke all on public.catalog_demo from public,anon,authenticated;
grant select on public.catalog_demo to anon,authenticated;
comment on view public.catalog_demo is 'Public demonstration only. Never exposes real drafts, exact stock, staff or private Storage references.';
commit;
