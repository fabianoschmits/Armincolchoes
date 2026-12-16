-- Base Box Victoria A-19 queen (SKU 20631): comprimento padrao queen.
-- Fabiano confirmou em 2026-12-16 que largura 158 usa o mesmo
-- comprimento dos outros queen do catalogo: 198 cm.
-- Corrige o cadastro e o snapshot publicado (loja/SEO leem o snapshot).
-- Idempotente.
update public.products
set length_cm = 198,
    published_snapshot = jsonb_set(
      coalesce(published_snapshot, '{}'::jsonb),
      '{product,length_cm}',
      '198'::jsonb,
      true
    ),
    published_at = now(),
    updated_at = now()
where sku = '20631'
  and width_cm = 158
  and height_cm = 19;
