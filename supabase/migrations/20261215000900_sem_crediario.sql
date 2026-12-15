-- Fabiano 2026-12-15: remover textos de crediario (entrada + parcelas) do
-- site enquanto confere o metodo de pagamento aceito vindo do site.
-- Descricoes nao continham o texto; ele vivia em products.payment_terms e
-- no published_snapshot. Precos A1 e Consultar preco nao mudam.
update public.products
set payment_terms = null,
    published_snapshot = case
      when published_snapshot is null then null
      else (published_snapshot #- '{product,payment_terms}'::text[]) - 'payment_terms'::text
    end
where payment_terms is not null
   or published_snapshot::text ilike '%credi%';
