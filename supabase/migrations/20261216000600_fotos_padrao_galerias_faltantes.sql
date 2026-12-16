-- Auditoria galerias padronizadas 2026-12-16: banco tinha 156 fotos /padrao/ de 162 esperadas (81 SKUs x 2).
-- Faltava 1 foto na galeria de 6 SKUs (arquivos ja publicados no site, HTTP 200):
-- 21756 quarto, 21846 fundo, 21930 fundo, 21933 fundo, 21934 fundo, 22130 quarto.
-- Corrige cada galeria para quarto + fundo azul + detalhes reais depois, e sincroniza published_snapshot.
-- Tambem renumera posicoes do Pikolin Bold (21697/21698/21701), que tinham buraco (0,1,4,5,6).
begin;

-- 21756 Pikolin Conjunto Box Balance Cross System Queen
delete from public.product_images where product_id='real-21756' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21756';
insert into public.product_images(product_id,position,url,alt_text) values
  ('real-21756',0,'/produtos-reais/pikolin/conjunto-box-balance-cross-system/padrao/21756/1-quarto.svg','Conjunto Box Balance Cross System'),
  ('real-21756',1,'/produtos-reais/pikolin/conjunto-box-balance-cross-system/padrao/21756/2-fundo.svg','Conjunto Box Balance Cross System');
update public.product_images set position=position-48 where product_id='real-21756' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',
  jsonb_build_array('/produtos-reais/pikolin/conjunto-box-balance-cross-system/padrao/21756/1-quarto.svg','/produtos-reais/pikolin/conjunto-box-balance-cross-system/padrao/21756/2-fundo.svg')
  || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),
  updated_at=now() where id='real-21756';

-- 21846 Gazin Colchao Opala com Pillow Solteiro
delete from public.product_images where product_id='real-21846' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21846';
insert into public.product_images(product_id,position,url,alt_text) values
  ('real-21846',0,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21846/1-quarto.svg','Colchão Opala com Pillow'),
  ('real-21846',1,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21846/2-fundo.svg','Colchão Opala com Pillow');
update public.product_images set position=position-48 where product_id='real-21846' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',
  jsonb_build_array('/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21846/1-quarto.svg','/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21846/2-fundo.svg')
  || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),
  updated_at=now() where id='real-21846';

-- 21930 Gazin Base Box Suede Liso Solteiro
delete from public.product_images where product_id='real-21930' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21930';
insert into public.product_images(product_id,position,url,alt_text) values
  ('real-21930',0,'/produtos-reais/gazin/base-box-suede-liso/padrao/21930/1-quarto.svg','Base Box Suede Liso'),
  ('real-21930',1,'/produtos-reais/gazin/base-box-suede-liso/padrao/21930/2-fundo.svg','Base Box Suede Liso');
update public.product_images set position=position-48 where product_id='real-21930' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',
  jsonb_build_array('/produtos-reais/gazin/base-box-suede-liso/padrao/21930/1-quarto.svg','/produtos-reais/gazin/base-box-suede-liso/padrao/21930/2-fundo.svg')
  || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),
  updated_at=now() where id='real-21930';

-- 21933 Gazin Base Box Suede Liso Solteiro
delete from public.product_images where product_id='real-21933' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21933';
insert into public.product_images(product_id,position,url,alt_text) values
  ('real-21933',0,'/produtos-reais/gazin/base-box-suede-liso/padrao/21933/1-quarto.svg','Base Box Suede Liso'),
  ('real-21933',1,'/produtos-reais/gazin/base-box-suede-liso/padrao/21933/2-fundo.svg','Base Box Suede Liso');
update public.product_images set position=position-48 where product_id='real-21933' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',
  jsonb_build_array('/produtos-reais/gazin/base-box-suede-liso/padrao/21933/1-quarto.svg','/produtos-reais/gazin/base-box-suede-liso/padrao/21933/2-fundo.svg')
  || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),
  updated_at=now() where id='real-21933';

-- 21934 Gazin Colchao Supreme Composto Euro Solteiro
delete from public.product_images where product_id='real-21934' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21934';
insert into public.product_images(product_id,position,url,alt_text) values
  ('real-21934',0,'/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21934/1-quarto.svg','Colchão Supreme Composto Euro'),
  ('real-21934',1,'/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21934/2-fundo.svg','Colchão Supreme Composto Euro');
update public.product_images set position=position-48 where product_id='real-21934' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',
  jsonb_build_array('/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21934/1-quarto.svg','/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21934/2-fundo.svg')
  || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),
  updated_at=now() where id='real-21934';

-- 22130 Gazin Colchao Stone Misto Queen
delete from public.product_images where product_id='real-22130' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22130';
insert into public.product_images(product_id,position,url,alt_text) values
  ('real-22130',0,'/produtos-reais/gazin/colchao-stone-misto/padrao/22130/1-quarto.svg','Colchão Stone Misto'),
  ('real-22130',1,'/produtos-reais/gazin/colchao-stone-misto/padrao/22130/2-fundo.svg','Colchão Stone Misto');
update public.product_images set position=position-48 where product_id='real-22130' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',
  jsonb_build_array('/produtos-reais/gazin/colchao-stone-misto/padrao/22130/1-quarto.svg','/produtos-reais/gazin/colchao-stone-misto/padrao/22130/2-fundo.svg')
  || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),
  updated_at=now() where id='real-22130';

-- Renumera posicoes Pikolin Bold sem mudar ordem (buraco 0,1,4,5,6 -> 0..4)
update public.product_images set position=position+50 where product_id in ('real-21697','real-21698','real-21701');
update public.product_images pi set position=r.rn-1
from (select id, row_number() over (partition by product_id order by position) as rn
      from public.product_images where product_id in ('real-21697','real-21698','real-21701')) r
where pi.id=r.id;

-- Renumera posicoes dos 6 corrigidos sem mudar ordem (detalhes ficariam em 3+)
update public.product_images set position=position+50
where product_id in ('real-21756','real-21846','real-21930','real-21933','real-21934','real-22130');
update public.product_images pi set position=r.rn-1
from (select id, row_number() over (partition by product_id order by position) as rn
      from public.product_images
      where product_id in ('real-21756','real-21846','real-21930','real-21933','real-21934','real-22130')) r
where pi.id=r.id;

commit;
