-- Fotos de referencia dos ZIPs do Fabiano (15/12/2026): mesmo modelo, cor/contexto de referencia.
-- Entram no fim da galeria do anuncio correto; produtos sem foto passam a exibir a foto do modelo.
-- Marcas: somente as do catalogo real ativas; sites oficiais King Koil/Pikolin.
begin;
create temp table _ref on commit drop as
select key as sku, value as images from jsonb_each($json${"19335": ["/produtos-reais/anjos/capa-para-formacao-de-conjunto-hotel-anjos/_referencias/sem-cor-informada/01-referencia.svg", "/produtos-reais/anjos/capa-para-formacao-de-conjunto-hotel-anjos/_referencias/sem-cor-informada/02-referencia.svg"], "17561": ["/produtos-reais/anjos/colchao-orthosono-d33/_referencias/sem-cor-informada/01-referencia.svg"], "20887": ["/produtos-reais/anjos/colchao-orthosono-d33/_referencias/sem-cor-informada/01-referencia.svg"], "22030": ["/produtos-reais/gazin/conjunto-box-dual-comfort-bicama/_referencias/marrom/01-referencia.svg"], "21049": ["/produtos-reais/gazin/conjunto-box-elegance-bicama/_referencias/marrom/01-referencia.svg", "/produtos-reais/gazin/conjunto-box-elegance-bicama/_referencias/marrom/02-referencia.svg"], "21135": ["/produtos-reais/gazin/conjunto-box-ibiza-bicama/_referencias/marrom-vinho-bege/01-referencia.svg", "/produtos-reais/gazin/conjunto-box-ibiza-bicama/_referencias/marrom-vinho-bege/02-referencia.svg", "/produtos-reais/gazin/conjunto-box-ibiza-bicama/_referencias/marrom-vinho-bege/03-referencia.svg"], "20101": ["/produtos-reais/inducol/base-box-somier-alpha/_referencias/preto/01-referencia.svg", "/produtos-reais/inducol/base-box-somier-alpha/_referencias/preto/02-referencia.svg"], "21618": ["/produtos-reais/king-koil/base-box-somier-we-amethist/_referencias/bege-creme-contexto/01-referencia.svg", "/produtos-reais/king-koil/base-box-somier-we-amethist/_referencias/bege-creme-contexto/02-referencia.svg"], "21367": ["/produtos-reais/king-koil/cama-ajustavel/_referencias/preto-grafite-sistema/01-referencia.svg"]}$json$::jsonb);
insert into public.product_images(product_id,position,url,alt_text)
select 'real-'||g.sku,
       coalesce((select max(position)+1 from public.product_images where product_id='real-'||g.sku),0)+(i.ordinality-1)::integer,
       i.value,p.name
from _ref g join public.products p on p.id='real-'||g.sku
cross join lateral jsonb_array_elements_text(g.images) with ordinality i(value,ordinality)
where not exists(select 1 from public.product_images x where x.product_id='real-'||g.sku and x.url=i.value);
update public.products p
set published_snapshot=jsonb_set(p.published_snapshot,'{images}',
  coalesce(p.published_snapshot->'images','[]'::jsonb) ||
  coalesce((select jsonb_agg(i.value order by i.ordinality) from jsonb_array_elements_text(g.images) with ordinality i(value,ordinality)
            where not coalesce(p.published_snapshot->'images','[]'::jsonb) @> jsonb_build_array(i.value)),'[]'::jsonb))
from _ref g where p.id='real-'||g.sku;
update public.brands set active=false where name in ('Castor','Ecoflex','Herval','Ortobom');
update public.brands set website='https://www.kingkoil.com.br/' where name='King Koil';
update public.brands set website='https://pikolin.com.br/produtos/' where name='Pikolin';
commit;
