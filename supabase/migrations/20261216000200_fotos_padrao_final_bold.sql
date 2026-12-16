-- Padrao final fotos: 1 quarto (cabeceira na parede) + 1 fundo azul + detalhes reais.
delete from public.product_images where product_id in ('real-21701','real-21698','real-21697') and url like '%/2-quarto.svg';
update public.product_images set position=position-1 where product_id in ('real-21701','real-21698','real-21697') and position>1;
update public.products p set published_snapshot=jsonb_set(p.published_snapshot,'{images}',(select jsonb_agg(u order by ord) from jsonb_array_elements_text(p.published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/2-quarto.svg')),updated_at=now() where p.id in ('real-21701','real-21698','real-21697');
