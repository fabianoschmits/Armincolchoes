-- Restaura as remocoes de fotos feitas pelo Fabiano em 2026-12-16.
-- A auditoria de galerias (20261216000600) recolocou 1 foto padronizada
-- em cada um destes 6 SKUs; ele confirmou que retirou porque nao queria.
-- Remove exatamente a foto recolocada, renumera posicoes e sincroniza
-- published_snapshot (pagina principal = painel). Idempotente.
-- Nao mexe no SKU 21692 (Base Lazzari, correcao pedida por ele).

with alvo(sku, url) as (
  values
    ('21930', '/produtos-reais/gazin/base-box-suede-liso/padrao/21930/2-fundo.svg'),
    ('21933', '/produtos-reais/gazin/base-box-suede-liso/padrao/21933/2-fundo.svg'),
    ('21846', '/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21846/2-fundo.svg'),
    ('22130', '/produtos-reais/gazin/colchao-stone-misto/padrao/22130/1-quarto.svg'),
    ('21934', '/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21934/2-fundo.svg'),
    ('21756', '/produtos-reais/pikolin/conjunto-box-balance-cross-system/padrao/21756/1-quarto.svg')
)
delete from public.product_images i
using public.products p, alvo a
where i.product_id = p.id and p.sku = a.sku and i.url = a.url;

-- Renumera posicoes preservando a ordem restante
with ordenadas as (
  select i.id,
         row_number() over (partition by i.product_id order by i.position, i.created_at) - 1 as nova
  from public.product_images i
  join public.products p on p.id = i.product_id
  where p.sku in ('21930','21933','21846','22130','21934','21756')
)
update public.product_images i
set position = o.nova
from ordenadas o
where i.id = o.id and i.position <> o.nova;

-- Sincroniza o snapshot publicado com a galeria do painel
update public.products p
set published_snapshot = jsonb_set(
      coalesce(p.published_snapshot, '{}'::jsonb),
      '{images}',
      coalesce((
        select jsonb_agg(i.url order by i.position)
        from public.product_images i
        where i.product_id = p.id
      ), '[]'::jsonb)
    ),
    published_at = now()
where p.sku in ('21930','21933','21846','22130','21934','21756')
  and p.listing_state = 'announced';
