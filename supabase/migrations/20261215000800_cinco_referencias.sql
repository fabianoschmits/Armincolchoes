-- 5 referências do print do Fabiano (15/12/2026): 21691, 21692, 21928, 19250, 21616.
-- Preço simbólico R$ 1,00 no banco (constraint price>0); vitrine mostra "Valor a combinar com o vendedor"
-- (price<=1 = priceOnRequest no frontend) até o Fabiano ajustar o valor real no painel.
-- 19542/21587 NÃO incluídos (correção dele: só os 5 do print).
begin;
create or replace view public.catalog_showcase with (security_invoker=false, security_barrier=true) as
  select p.id, s.name, b.name as brand, s.category as cat, s.technology as type, s.size, s.comfort,
    s.description, s.features, s.materials, s.density, s.width_cm, s.length_cm, s.height_cm,
    s.weight_per_person_kg, s.color, s.warranty,
    (p.stock > 0 and s.price is not null) as available,
    case when p.stock > 0 then s.price end as price,
    case when p.stock > 0 and s.old_price > s.price and (s.offer_start is null or s.offer_start <= now()) and (s.offer_end is null or s.offer_end > now()) then s.old_price end as old,
    s.installments, s.interest_free, s.featured,
    case when p.stock>0 and (s.offer_start is null or s.offer_start<=now()) and (s.offer_end is null or s.offer_end>now()) then ch.position end as carousel_position,
    coalesce(img.images,'[]'::jsonb) as images, img.images->>0 as img,
    p.is_demo, p.published_at, s.product_group_id, g.name as group_name, s.payment_terms, s.sku
  from public.products p
  cross join lateral jsonb_to_record(p.published_snapshot->'product') as s(
    name text, brand_id bigint, category text, technology text, size text, comfort text,
    description text, features text, materials text, density text, width_cm numeric, length_cm numeric,
    height_cm numeric, weight_per_person_kg numeric, color text, warranty text, price numeric(12,2),
    old_price numeric(12,2), offer_start timestamptz, offer_end timestamptz, installments integer,
    interest_free boolean, featured boolean, product_group_id uuid, payment_terms text, sku text)
  join public.brands b on b.id=s.brand_id and b.active
  join public.categories ct on ct.name=s.category and ct.active
  left join public.product_groups g on g.id=s.product_group_id and g.brand_id=s.brand_id
  left join public.carousel_highlights ch on ch.product_id=p.id
  left join lateral (
    select jsonb_agg(case when x.url like 'storage://armin-drafts/'||p.id||'/%'
      then '/api/product-image?product='||p.id||'&v='||(p.published_snapshot->>'version')||'&image='||(x.pos-1)::text
      else x.url end order by x.pos) as images
    from jsonb_array_elements_text(p.published_snapshot->'images') with ordinality x(url,pos)) img on true
  where p.listing_state='announced' and p.catalog_removed_at is null and p.deleted_at is null
    and p.published_snapshot is not null and (p.status='published' or (p.is_demo and p.status='draft'));
revoke all on public.catalog_showcase from public, anon, authenticated;
grant select on public.catalog_showcase to anon, authenticated;
create or replace view public.catalog_public with (security_invoker=false, security_barrier=true) as
  select c.id,c.name,c.brand,c.cat,c.type,c.size,c.comfort,c.description,c.features,c.materials,c.density,
    c.width_cm,c.length_cm,c.height_cm,c.weight_per_person_kg,c.color,c.warranty,c.available,c.price,c.old,
    c.installments,c.interest_free,c.featured,c.carousel_position,c.images,c.img,c.product_group_id,c.group_name,c.payment_terms,c.sku
  from public.catalog_showcase c where not c.is_demo;
revoke all on public.catalog_public from public, anon, authenticated;
grant select on public.catalog_public to anon, authenticated;

create temp table _add5 on commit drop as
select * from jsonb_to_recordset($json$[{"id": "real-21691", "sku": "21691", "brand": "Gazin", "name": "Colchão Lazzari com Pillow", "family": "Colchão Lazzari com Pillow", "category": "Colchões", "technology": "Molas ensacadas", "size": "King", "comfort": null, "description": "Colchão Lazzari com Pillow Top. Valor a combinar com o vendedor.", "features": "Código de referência: 21691 · Ref. fabricante: 193x40x203 (901388)", "density": null, "width_cm": 193, "length_cm": 203, "height_cm": 40, "color": "Cinza", "price": 1, "stock": 2, "source_url": "https://www.gazin.com.br/produto/colchao-cama-box-gazin-molas-bluewave-com-pillow-top-king-size-lazzari-193x203/6906/sem-cor/sem-voltagem", "payment_terms": "Valor e condições a combinar com o vendedor", "installments": 1, "images": ["/produtos-reais/gazin/conjunto-lazzari-com-pillow/sem-cor-informada/01-principal.svg", "/produtos-reais/gazin/conjunto-lazzari-com-pillow/sem-cor-informada/02-detalhe.svg"]}, {"id": "real-21692", "sku": "21692", "brand": "Gazin", "name": "Base Box Lazzari", "family": "Base Box Lazzari", "category": "Bases", "technology": null, "size": "King", "comfort": null, "description": "Base box Lazzari (unidade). Valor a combinar com o vendedor.", "features": "Código de referência: 21692 · Ref. fabricante: 96x31x203 (325858)", "density": null, "width_cm": 96, "length_cm": 203, "height_cm": 31, "color": "Chumbo", "price": 1, "stock": 4, "source_url": null, "payment_terms": "Valor e condições a combinar com o vendedor", "installments": 1, "images": ["/produtos-reais/gazin/conjunto-lazzari-com-pillow/sem-cor-informada/01-principal.svg", "/produtos-reais/gazin/conjunto-lazzari-com-pillow/sem-cor-informada/02-detalhe.svg"]}, {"id": "real-21928", "sku": "21928", "brand": "Gazin", "name": "Colchão New Vip com Pillow", "family": "Colchão New Vip com Pillow", "category": "Colchões", "technology": "Molas ensacadas", "size": "Queen", "comfort": null, "description": "Colchão de molas ensacadas com Pillow Top. Valor a combinar com o vendedor.", "features": "Código de referência: 21928 · Ref. fabricante: 158x31x198 Bege (202698) · Capacidade informada: 120 kg — confirmar com o vendedor.", "density": null, "width_cm": 158, "length_cm": 198, "height_cm": 31, "color": "Bege", "price": 1, "stock": 1, "source_url": "https://lojastopmoveis.com.br", "payment_terms": "Valor e condições a combinar com o vendedor", "installments": 1, "images": ["/produtos-reais/gazin/colchao-new-vip-com-pillow/bege/01-principal.svg", "/produtos-reais/gazin/colchao-new-vip-com-pillow/bege/02-detalhe.svg", "/produtos-reais/gazin/colchao-new-vip-com-pillow/bege/03-detalhe.svg"]}, {"id": "real-19250", "sku": "19250", "brand": "Inducol", "name": "Colchão Frankfurt SoftGel com Pillow", "family": "Colchão Frankfurt SoftGel com Pillow", "category": "Colchões", "technology": "Molas LFK", "size": "Casal", "comfort": "Firme", "description": "Colchão Frankfurt SoftGel com Pillow, firme. Valor a combinar com o vendedor.", "features": "Código de referência: 19250 · Ref. fabricante: 138x30x188-Firme c/Pillow", "density": null, "width_cm": 138, "length_cm": 188, "height_cm": 30, "color": null, "price": 1, "stock": 1, "source_url": "https://exclusivakingkoil.com.br/page/4/", "payment_terms": "Valor e condições a combinar com o vendedor", "installments": 1, "images": ["/produtos-reais/inducol/colchao-frankfurt-softgel-com-pillow/principal.svg"]}, {"id": "real-21616", "sku": "21616", "brand": "Inducol", "name": "Colchão Frankfurt SoftGel com Pillow", "family": "Colchão Frankfurt SoftGel com Pillow", "category": "Colchões", "technology": "Molas LFK", "size": "King", "comfort": "Firme", "description": "Colchão Frankfurt SoftGel com Pillow, firme. Valor a combinar com o vendedor.", "features": "Código de referência: 21616 · Ref. fabricante: 193x30x203-Firme c/Pillow", "density": null, "width_cm": 193, "length_cm": 203, "height_cm": 30, "color": null, "price": 1, "stock": 1, "source_url": "https://exclusivakingkoil.com.br/page/4/", "payment_terms": "Valor e condições a combinar com o vendedor", "installments": 1, "images": ["/produtos-reais/inducol/colchao-frankfurt-softgel-com-pillow/principal.svg"]}]$json$::jsonb) as x(
  id text, sku text, brand text, name text, family text, category text, technology text, size text, comfort text,
  description text, features text, density text, width_cm numeric, length_cm numeric, height_cm numeric,
  color text, price numeric, stock integer, source_url text, payment_terms text, installments integer, images jsonb);

insert into public.product_groups(name,brand_id)
select distinct r.family,b.id from _add5 r join public.brands b on b.name=r.brand
on conflict (brand_id,lower(btrim(name))) do nothing;

delete from public.product_images where product_id in (select id from _add5);
insert into public.products(id,brand_id,name,category,technology,size,comfort,sku,description,features,density,
  width_cm,length_cm,height_cm,color,price,stock,minimum_stock,installments,interest_free,featured,
  source_url,payment_terms,status,is_demo,listing_state,published_at,product_group_id,published_snapshot)
select r.id,b.id,r.name,r.category,r.technology,r.size,r.comfort,r.sku,r.description,r.features,r.density,
  r.width_cm,r.length_cm,r.height_cm,r.color,r.price,r.stock,1,r.installments,false,false,
  r.source_url,r.payment_terms,'published',false,'announced',now(),g.id,
  jsonb_build_object('version',gen_random_uuid(),'images',r.images,'product',jsonb_build_object(
    'id',r.id,'brand_id',b.id,'name',r.name,'category',r.category,'technology',r.technology,'size',r.size,
    'comfort',r.comfort,'sku',r.sku,'description',r.description,'features',r.features,'density',r.density,
    'width_cm',r.width_cm,'length_cm',r.length_cm,'height_cm',r.height_cm,'color',r.color,'price',r.price,
    'old_price',null,'stock',r.stock,'minimum_stock',1,'installments',r.installments,'interest_free',false,
    'featured',false,'offer_start',null,'offer_end',null,
    'source_url',r.source_url,'status','published','is_demo',false,'listing_state','announced',
    'product_group_id',g.id,'payment_terms',r.payment_terms))
from _add5 r
join public.brands b on b.name=r.brand
join public.product_groups g on g.brand_id=b.id and lower(btrim(g.name))=lower(btrim(r.family))
on conflict (id) do update set brand_id=excluded.brand_id,name=excluded.name,category=excluded.category,
  technology=excluded.technology,size=excluded.size,comfort=excluded.comfort,sku=excluded.sku,
  description=excluded.description,features=excluded.features,width_cm=excluded.width_cm,
  length_cm=excluded.length_cm,height_cm=excluded.height_cm,color=excluded.color,stock=excluded.stock,
  source_url=excluded.source_url,payment_terms=excluded.payment_terms,status='published',is_demo=false,
  listing_state='announced',product_group_id=excluded.product_group_id,published_snapshot=excluded.published_snapshot,
  deleted_at=null,catalog_removed_at=null;

insert into public.product_images(product_id,position,url,alt_text)
select r.id,(i.ordinality-1)::integer,i.value,r.brand||' '||r.name
from _add5 r cross join lateral jsonb_array_elements_text(r.images) with ordinality i(value,ordinality);
commit;
