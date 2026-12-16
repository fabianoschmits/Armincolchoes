-- Base Box Lazzari King 21692: fotos padrao so base (king dupla longitudinal) na frente da galeria.
begin;
delete from public.product_images where product_id='real-21692' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21692';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21692',0,'/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21692/1-quarto.svg','Gazin Base Box Lazzari King'),('real-21692',1,'/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21692/2-fundo.svg','Gazin Base Box Lazzari King');
update public.product_images set position=position-48 where product_id='real-21692' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21692/1-quarto.svg','/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21692/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21692';
commit;
