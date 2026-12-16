-- Fotos padronizadas todos anuncios: 1 quarto + 1 fundo azul + detalhes reais depois.
-- Gerado 2026-12-16. Pikolin Bold mantem arquivos atuais (1-quarto/3-fundo, teste logo).
begin;
-- 19335 Anjos Capa para Formação de Conjunto Hotel Anjos King
delete from public.product_images where product_id='real-19335' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-19335';
insert into public.product_images(product_id,position,url,alt_text) values ('real-19335',0,'/produtos-reais/anjos/capa-para-formacao-de-conjunto-hotel-anjos/padrao/19335/1-quarto.svg','Anjos Capa para Formação de Conjunto Hotel Anjos King'),('real-19335',1,'/produtos-reais/anjos/capa-para-formacao-de-conjunto-hotel-anjos/padrao/19335/2-fundo.svg','Anjos Capa para Formação de Conjunto Hotel Anjos King');
update public.product_images set position=position-48 where product_id='real-19335' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/anjos/capa-para-formacao-de-conjunto-hotel-anjos/padrao/19335/1-quarto.svg','/produtos-reais/anjos/capa-para-formacao-de-conjunto-hotel-anjos/padrao/19335/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-19335';
-- 20887 Anjos Colchão Orthosono D33 Queen
delete from public.product_images where product_id='real-20887' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20887';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20887',0,'/produtos-reais/anjos/colchao-orthosono-d33/padrao/20887/1-quarto.svg','Anjos Colchão Orthosono D33 Queen'),('real-20887',1,'/produtos-reais/anjos/colchao-orthosono-d33/padrao/20887/2-fundo.svg','Anjos Colchão Orthosono D33 Queen');
update public.product_images set position=position-48 where product_id='real-20887' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/anjos/colchao-orthosono-d33/padrao/20887/1-quarto.svg','/produtos-reais/anjos/colchao-orthosono-d33/padrao/20887/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20887';
-- 17561 Anjos Colchão Orthosono D33 Casal
delete from public.product_images where product_id='real-17561' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-17561';
insert into public.product_images(product_id,position,url,alt_text) values ('real-17561',0,'/produtos-reais/anjos/colchao-orthosono-d33/padrao/17561/1-quarto.svg','Anjos Colchão Orthosono D33 Casal'),('real-17561',1,'/produtos-reais/anjos/colchao-orthosono-d33/padrao/17561/2-fundo.svg','Anjos Colchão Orthosono D33 Casal');
update public.product_images set position=position-48 where product_id='real-17561' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/anjos/colchao-orthosono-d33/padrao/17561/1-quarto.svg','/produtos-reais/anjos/colchao-orthosono-d33/padrao/17561/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-17561';
-- 20297 Anjos Colchão Orthosono One D33 Queen
delete from public.product_images where product_id='real-20297' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20297';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20297',0,'/produtos-reais/anjos/colchao-orthosono-one-d33/padrao/20297/1-quarto.svg','Anjos Colchão Orthosono One D33 Queen'),('real-20297',1,'/produtos-reais/anjos/colchao-orthosono-one-d33/padrao/20297/2-fundo.svg','Anjos Colchão Orthosono One D33 Queen');
update public.product_images set position=position-48 where product_id='real-20297' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/anjos/colchao-orthosono-one-d33/padrao/20297/1-quarto.svg','/produtos-reais/anjos/colchao-orthosono-one-d33/padrao/20297/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20297';
-- 21930 Gazin Base Box Suede Liso Solteiro
delete from public.product_images where product_id='real-21930' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21930';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21930',0,'/produtos-reais/gazin/base-box-suede-liso/padrao/21930/1-quarto.svg','Gazin Base Box Suede Liso Solteiro'),('real-21930',1,'/produtos-reais/gazin/base-box-suede-liso/padrao/21930/2-fundo.svg','Gazin Base Box Suede Liso Solteiro');
update public.product_images set position=position-48 where product_id='real-21930' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/base-box-suede-liso/padrao/21930/1-quarto.svg','/produtos-reais/gazin/base-box-suede-liso/padrao/21930/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21930';
-- 21933 Gazin Base Box Suede Liso Solteiro
delete from public.product_images where product_id='real-21933' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21933';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21933',0,'/produtos-reais/gazin/base-box-suede-liso/padrao/21933/1-quarto.svg','Gazin Base Box Suede Liso Solteiro'),('real-21933',1,'/produtos-reais/gazin/base-box-suede-liso/padrao/21933/2-fundo.svg','Gazin Base Box Suede Liso Solteiro');
update public.product_images set position=position-48 where product_id='real-21933' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/base-box-suede-liso/padrao/21933/1-quarto.svg','/produtos-reais/gazin/base-box-suede-liso/padrao/21933/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21933';
-- 21932 Gazin Base Box Suede Liso Solteiro
delete from public.product_images where product_id='real-21932' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21932';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21932',0,'/produtos-reais/gazin/base-box-suede-liso/padrao/21932/1-quarto.svg','Gazin Base Box Suede Liso Solteiro'),('real-21932',1,'/produtos-reais/gazin/base-box-suede-liso/padrao/21932/2-fundo.svg','Gazin Base Box Suede Liso Solteiro');
update public.product_images set position=position-48 where product_id='real-21932' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/base-box-suede-liso/padrao/21932/1-quarto.svg','/produtos-reais/gazin/base-box-suede-liso/padrao/21932/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21932';
-- 21931 Gazin Base Box Suede Liso Casal
delete from public.product_images where product_id='real-21931' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21931';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21931',0,'/produtos-reais/gazin/base-box-suede-liso/padrao/21931/1-quarto.svg','Gazin Base Box Suede Liso Casal'),('real-21931',1,'/produtos-reais/gazin/base-box-suede-liso/padrao/21931/2-fundo.svg','Gazin Base Box Suede Liso Casal');
update public.product_images set position=position-48 where product_id='real-21931' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/base-box-suede-liso/padrao/21931/1-quarto.svg','/produtos-reais/gazin/base-box-suede-liso/padrao/21931/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21931';
-- 21937 Gazin Cama Box Conjugada Supreme Euro Casal
delete from public.product_images where product_id='real-21937' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21937';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21937',0,'/produtos-reais/gazin/cama-box-conjugada-supreme-euro/padrao/21937/1-quarto.svg','Gazin Cama Box Conjugada Supreme Euro Casal'),('real-21937',1,'/produtos-reais/gazin/cama-box-conjugada-supreme-euro/padrao/21937/2-fundo.svg','Gazin Cama Box Conjugada Supreme Euro Casal');
update public.product_images set position=position-48 where product_id='real-21937' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/cama-box-conjugada-supreme-euro/padrao/21937/1-quarto.svg','/produtos-reais/gazin/cama-box-conjugada-supreme-euro/padrao/21937/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21937';
-- 20950 Gazin Colchão Dream D20 Casal
delete from public.product_images where product_id='real-20950' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20950';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20950',0,'/produtos-reais/gazin/colchao-dream-d20/padrao/20950/1-quarto.svg','Gazin Colchão Dream D20 Casal'),('real-20950',1,'/produtos-reais/gazin/colchao-dream-d20/padrao/20950/2-fundo.svg','Gazin Colchão Dream D20 Casal');
update public.product_images set position=position-48 where product_id='real-20950' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-dream-d20/padrao/20950/1-quarto.svg','/produtos-reais/gazin/colchao-dream-d20/padrao/20950/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20950';
-- 20951 Gazin Colchão Dream D20 Casal
delete from public.product_images where product_id='real-20951' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20951';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20951',0,'/produtos-reais/gazin/colchao-dream-d20/padrao/20951/1-quarto.svg','Gazin Colchão Dream D20 Casal'),('real-20951',1,'/produtos-reais/gazin/colchao-dream-d20/padrao/20951/2-fundo.svg','Gazin Colchão Dream D20 Casal');
update public.product_images set position=position-48 where product_id='real-20951' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-dream-d20/padrao/20951/1-quarto.svg','/produtos-reais/gazin/colchao-dream-d20/padrao/20951/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20951';
-- 20952 Gazin Colchão Dream D33 Solteiro
delete from public.product_images where product_id='real-20952' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20952';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20952',0,'/produtos-reais/gazin/colchao-dream-d33/padrao/20952/1-quarto.svg','Gazin Colchão Dream D33 Solteiro'),('real-20952',1,'/produtos-reais/gazin/colchao-dream-d33/padrao/20952/2-fundo.svg','Gazin Colchão Dream D33 Solteiro');
update public.product_images set position=position-48 where product_id='real-20952' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-dream-d33/padrao/20952/1-quarto.svg','/produtos-reais/gazin/colchao-dream-d33/padrao/20952/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20952';
-- 20954 Gazin Colchão Dream D33 Casal
delete from public.product_images where product_id='real-20954' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20954';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20954',0,'/produtos-reais/gazin/colchao-dream-d33/padrao/20954/1-quarto.svg','Gazin Colchão Dream D33 Casal'),('real-20954',1,'/produtos-reais/gazin/colchao-dream-d33/padrao/20954/2-fundo.svg','Gazin Colchão Dream D33 Casal');
update public.product_images set position=position-48 where product_id='real-20954' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-dream-d33/padrao/20954/1-quarto.svg','/produtos-reais/gazin/colchao-dream-d33/padrao/20954/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20954';
-- 20955 Gazin Colchão Dream D33 Casal
delete from public.product_images where product_id='real-20955' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20955';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20955',0,'/produtos-reais/gazin/colchao-dream-d33/padrao/20955/1-quarto.svg','Gazin Colchão Dream D33 Casal'),('real-20955',1,'/produtos-reais/gazin/colchao-dream-d33/padrao/20955/2-fundo.svg','Gazin Colchão Dream D33 Casal');
update public.product_images set position=position-48 where product_id='real-20955' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-dream-d33/padrao/20955/1-quarto.svg','/produtos-reais/gazin/colchao-dream-d33/padrao/20955/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20955';
-- 20956 Gazin Colchão Dream D33 Queen
delete from public.product_images where product_id='real-20956' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20956';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20956',0,'/produtos-reais/gazin/colchao-dream-d33/padrao/20956/1-quarto.svg','Gazin Colchão Dream D33 Queen'),('real-20956',1,'/produtos-reais/gazin/colchao-dream-d33/padrao/20956/2-fundo.svg','Gazin Colchão Dream D33 Queen');
update public.product_images set position=position-48 where product_id='real-20956' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-dream-d33/padrao/20956/1-quarto.svg','/produtos-reais/gazin/colchao-dream-d33/padrao/20956/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20956';
-- 20957 Gazin Colchão Dream D33 Solteiro
delete from public.product_images where product_id='real-20957' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20957';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20957',0,'/produtos-reais/gazin/colchao-dream-d33/padrao/20957/1-quarto.svg','Gazin Colchão Dream D33 Solteiro'),('real-20957',1,'/produtos-reais/gazin/colchao-dream-d33/padrao/20957/2-fundo.svg','Gazin Colchão Dream D33 Solteiro');
update public.product_images set position=position-48 where product_id='real-20957' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-dream-d33/padrao/20957/1-quarto.svg','/produtos-reais/gazin/colchao-dream-d33/padrao/20957/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20957';
-- 22132 Gazin Colchão Flora Casal
delete from public.product_images where product_id='real-22132' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22132';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22132',0,'/produtos-reais/gazin/colchao-flora/padrao/22132/1-quarto.svg','Gazin Colchão Flora Casal'),('real-22132',1,'/produtos-reais/gazin/colchao-flora/padrao/22132/2-fundo.svg','Gazin Colchão Flora Casal');
update public.product_images set position=position-48 where product_id='real-22132' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-flora/padrao/22132/1-quarto.svg','/produtos-reais/gazin/colchao-flora/padrao/22132/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22132';
-- 22131 Gazin Colchão Flora Solteiro
delete from public.product_images where product_id='real-22131' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22131';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22131',0,'/produtos-reais/gazin/colchao-flora/padrao/22131/1-quarto.svg','Gazin Colchão Flora Solteiro'),('real-22131',1,'/produtos-reais/gazin/colchao-flora/padrao/22131/2-fundo.svg','Gazin Colchão Flora Solteiro');
update public.product_images set position=position-48 where product_id='real-22131' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-flora/padrao/22131/1-quarto.svg','/produtos-reais/gazin/colchao-flora/padrao/22131/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22131';
-- 21673 Gazin Colchão Infantil Supreme D18 Infantil
delete from public.product_images where product_id='real-21673' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21673';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21673',0,'/produtos-reais/gazin/colchao-infantil-supreme-d18/padrao/21673/1-quarto.svg','Gazin Colchão Infantil Supreme D18 Infantil'),('real-21673',1,'/produtos-reais/gazin/colchao-infantil-supreme-d18/padrao/21673/2-fundo.svg','Gazin Colchão Infantil Supreme D18 Infantil');
update public.product_images set position=position-48 where product_id='real-21673' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-infantil-supreme-d18/padrao/21673/1-quarto.svg','/produtos-reais/gazin/colchao-infantil-supreme-d18/padrao/21673/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21673';
-- 21693 Gazin Colchão Infantil Supreme D18 Infantil
delete from public.product_images where product_id='real-21693' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21693';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21693',0,'/produtos-reais/gazin/colchao-infantil-supreme-d18/padrao/21693/1-quarto.svg','Gazin Colchão Infantil Supreme D18 Infantil'),('real-21693',1,'/produtos-reais/gazin/colchao-infantil-supreme-d18/padrao/21693/2-fundo.svg','Gazin Colchão Infantil Supreme D18 Infantil');
update public.product_images set position=position-48 where product_id='real-21693' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-infantil-supreme-d18/padrao/21693/1-quarto.svg','/produtos-reais/gazin/colchao-infantil-supreme-d18/padrao/21693/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21693';
-- 21674 Gazin Colchão Infantil Supreme D18 Infantil
delete from public.product_images where product_id='real-21674' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21674';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21674',0,'/produtos-reais/gazin/colchao-infantil-supreme-d18/padrao/21674/1-quarto.svg','Gazin Colchão Infantil Supreme D18 Infantil'),('real-21674',1,'/produtos-reais/gazin/colchao-infantil-supreme-d18/padrao/21674/2-fundo.svg','Gazin Colchão Infantil Supreme D18 Infantil');
update public.product_images set position=position-48 where product_id='real-21674' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-infantil-supreme-d18/padrao/21674/1-quarto.svg','/produtos-reais/gazin/colchao-infantil-supreme-d18/padrao/21674/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21674';
-- 21928 Gazin Colchão New Vip com Pillow Queen
delete from public.product_images where product_id='real-21928' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21928';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21928',0,'/produtos-reais/gazin/colchao-new-vip-com-pillow/padrao/21928/1-quarto.svg','Gazin Colchão New Vip com Pillow Queen'),('real-21928',1,'/produtos-reais/gazin/colchao-new-vip-com-pillow/padrao/21928/2-fundo.svg','Gazin Colchão New Vip com Pillow Queen');
update public.product_images set position=position-48 where product_id='real-21928' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-new-vip-com-pillow/padrao/21928/1-quarto.svg','/produtos-reais/gazin/colchao-new-vip-com-pillow/padrao/21928/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21928';
-- 21929 Gazin Colchão New Vip com Pillow King
delete from public.product_images where product_id='real-21929' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21929';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21929',0,'/produtos-reais/gazin/colchao-new-vip-com-pillow/padrao/21929/1-quarto.svg','Gazin Colchão New Vip com Pillow King'),('real-21929',1,'/produtos-reais/gazin/colchao-new-vip-com-pillow/padrao/21929/2-fundo.svg','Gazin Colchão New Vip com Pillow King');
update public.product_images set position=position-48 where product_id='real-21929' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-new-vip-com-pillow/padrao/21929/1-quarto.svg','/produtos-reais/gazin/colchao-new-vip-com-pillow/padrao/21929/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21929';
-- 21927 Gazin Colchão New Vip com Pillow Casal
delete from public.product_images where product_id='real-21927' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21927';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21927',0,'/produtos-reais/gazin/colchao-new-vip-com-pillow/padrao/21927/1-quarto.svg','Gazin Colchão New Vip com Pillow Casal'),('real-21927',1,'/produtos-reais/gazin/colchao-new-vip-com-pillow/padrao/21927/2-fundo.svg','Gazin Colchão New Vip com Pillow Casal');
update public.product_images set position=position-48 where product_id='real-21927' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-new-vip-com-pillow/padrao/21927/1-quarto.svg','/produtos-reais/gazin/colchao-new-vip-com-pillow/padrao/21927/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21927';
-- 21538 Gazin Colchão Opala com Pillow King
delete from public.product_images where product_id='real-21538' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21538';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21538',0,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21538/1-quarto.svg','Gazin Colchão Opala com Pillow King'),('real-21538',1,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21538/2-fundo.svg','Gazin Colchão Opala com Pillow King');
update public.product_images set position=position-48 where product_id='real-21538' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21538/1-quarto.svg','/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21538/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21538';
-- 21059 Gazin Colchão Opala com Pillow Casal
delete from public.product_images where product_id='real-21059' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21059';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21059',0,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21059/1-quarto.svg','Gazin Colchão Opala com Pillow Casal'),('real-21059',1,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21059/2-fundo.svg','Gazin Colchão Opala com Pillow Casal');
update public.product_images set position=position-48 where product_id='real-21059' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21059/1-quarto.svg','/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21059/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21059';
-- 21057 Gazin Colchão Opala com Pillow Queen
delete from public.product_images where product_id='real-21057' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21057';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21057',0,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21057/1-quarto.svg','Gazin Colchão Opala com Pillow Queen'),('real-21057',1,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21057/2-fundo.svg','Gazin Colchão Opala com Pillow Queen');
update public.product_images set position=position-48 where product_id='real-21057' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21057/1-quarto.svg','/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21057/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21057';
-- 21061 Gazin Colchão Opala com Pillow Solteiro
delete from public.product_images where product_id='real-21061' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21061';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21061',0,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21061/1-quarto.svg','Gazin Colchão Opala com Pillow Solteiro'),('real-21061',1,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21061/2-fundo.svg','Gazin Colchão Opala com Pillow Solteiro');
update public.product_images set position=position-48 where product_id='real-21061' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21061/1-quarto.svg','/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21061/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21061';
-- 21207 Gazin Colchão Opala com Pillow Queen
delete from public.product_images where product_id='real-21207' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21207';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21207',0,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21207/1-quarto.svg','Gazin Colchão Opala com Pillow Queen'),('real-21207',1,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21207/2-fundo.svg','Gazin Colchão Opala com Pillow Queen');
update public.product_images set position=position-48 where product_id='real-21207' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21207/1-quarto.svg','/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21207/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21207';
-- 21539 Gazin Colchão Opala com Pillow King
delete from public.product_images where product_id='real-21539' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21539';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21539',0,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21539/1-quarto.svg','Gazin Colchão Opala com Pillow King'),('real-21539',1,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21539/2-fundo.svg','Gazin Colchão Opala com Pillow King');
update public.product_images set position=position-48 where product_id='real-21539' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21539/1-quarto.svg','/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21539/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21539';
-- 21341 Gazin Colchão Opala com Pillow Casal
delete from public.product_images where product_id='real-21341' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21341';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21341',0,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21341/1-quarto.svg','Gazin Colchão Opala com Pillow Casal'),('real-21341',1,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21341/2-fundo.svg','Gazin Colchão Opala com Pillow Casal');
update public.product_images set position=position-48 where product_id='real-21341' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21341/1-quarto.svg','/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21341/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21341';
-- 21846 Gazin Colchão Opala com Pillow Solteiro
delete from public.product_images where product_id='real-21846' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21846';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21846',0,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21846/1-quarto.svg','Gazin Colchão Opala com Pillow Solteiro'),('real-21846',1,'/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21846/2-fundo.svg','Gazin Colchão Opala com Pillow Solteiro');
update public.product_images set position=position-48 where product_id='real-21846' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21846/1-quarto.svg','/produtos-reais/gazin/colchao-opala-com-pillow/padrao/21846/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21846';
-- 22129 Gazin Colchão Stone Misto Casal
delete from public.product_images where product_id='real-22129' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22129';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22129',0,'/produtos-reais/gazin/colchao-stone-misto/padrao/22129/1-quarto.svg','Gazin Colchão Stone Misto Casal'),('real-22129',1,'/produtos-reais/gazin/colchao-stone-misto/padrao/22129/2-fundo.svg','Gazin Colchão Stone Misto Casal');
update public.product_images set position=position-48 where product_id='real-22129' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-stone-misto/padrao/22129/1-quarto.svg','/produtos-reais/gazin/colchao-stone-misto/padrao/22129/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22129';
-- 22130 Gazin Colchão Stone Misto Queen
delete from public.product_images where product_id='real-22130' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22130';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22130',0,'/produtos-reais/gazin/colchao-stone-misto/padrao/22130/1-quarto.svg','Gazin Colchão Stone Misto Queen'),('real-22130',1,'/produtos-reais/gazin/colchao-stone-misto/padrao/22130/2-fundo.svg','Gazin Colchão Stone Misto Queen');
update public.product_images set position=position-48 where product_id='real-22130' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-stone-misto/padrao/22130/1-quarto.svg','/produtos-reais/gazin/colchao-stone-misto/padrao/22130/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22130';
-- 22128 Gazin Colchão Stone Misto Solteiro
delete from public.product_images where product_id='real-22128' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22128';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22128',0,'/produtos-reais/gazin/colchao-stone-misto/padrao/22128/1-quarto.svg','Gazin Colchão Stone Misto Solteiro'),('real-22128',1,'/produtos-reais/gazin/colchao-stone-misto/padrao/22128/2-fundo.svg','Gazin Colchão Stone Misto Solteiro');
update public.product_images set position=position-48 where product_id='real-22128' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-stone-misto/padrao/22128/1-quarto.svg','/produtos-reais/gazin/colchao-stone-misto/padrao/22128/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22128';
-- 21935 Gazin Colchão Supreme Composto Euro Casal
delete from public.product_images where product_id='real-21935' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21935';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21935',0,'/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21935/1-quarto.svg','Gazin Colchão Supreme Composto Euro Casal'),('real-21935',1,'/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21935/2-fundo.svg','Gazin Colchão Supreme Composto Euro Casal');
update public.product_images set position=position-48 where product_id='real-21935' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21935/1-quarto.svg','/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21935/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21935';
-- 21934 Gazin Colchão Supreme Composto Euro Solteiro
delete from public.product_images where product_id='real-21934' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21934';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21934',0,'/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21934/1-quarto.svg','Gazin Colchão Supreme Composto Euro Solteiro'),('real-21934',1,'/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21934/2-fundo.svg','Gazin Colchão Supreme Composto Euro Solteiro');
update public.product_images set position=position-48 where product_id='real-21934' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21934/1-quarto.svg','/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21934/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21934';
-- 21695 Gazin Colchão Supreme Composto Euro Casal
delete from public.product_images where product_id='real-21695' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21695';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21695',0,'/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21695/1-quarto.svg','Gazin Colchão Supreme Composto Euro Casal'),('real-21695',1,'/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21695/2-fundo.svg','Gazin Colchão Supreme Composto Euro Casal');
update public.product_images set position=position-48 where product_id='real-21695' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21695/1-quarto.svg','/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21695/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21695';
-- 21696 Gazin Colchão Supreme Composto Euro Queen
delete from public.product_images where product_id='real-21696' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21696';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21696',0,'/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21696/1-quarto.svg','Gazin Colchão Supreme Composto Euro Queen'),('real-21696',1,'/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21696/2-fundo.svg','Gazin Colchão Supreme Composto Euro Queen');
update public.product_images set position=position-48 where product_id='real-21696' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21696/1-quarto.svg','/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21696/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21696';
-- 21694 Gazin Colchão Supreme Composto Euro Solteiro
delete from public.product_images where product_id='real-21694' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21694';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21694',0,'/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21694/1-quarto.svg','Gazin Colchão Supreme Composto Euro Solteiro'),('real-21694',1,'/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21694/2-fundo.svg','Gazin Colchão Supreme Composto Euro Solteiro');
update public.product_images set position=position-48 where product_id='real-21694' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21694/1-quarto.svg','/produtos-reais/gazin/colchao-supreme-composto-euro/padrao/21694/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21694';
-- 22124 Gazin Colchão Supreme D33 Solteiro
delete from public.product_images where product_id='real-22124' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22124';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22124',0,'/produtos-reais/gazin/colchao-supreme-d33/padrao/22124/1-quarto.svg','Gazin Colchão Supreme D33 Solteiro'),('real-22124',1,'/produtos-reais/gazin/colchao-supreme-d33/padrao/22124/2-fundo.svg','Gazin Colchão Supreme D33 Solteiro');
update public.product_images set position=position-48 where product_id='real-22124' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-supreme-d33/padrao/22124/1-quarto.svg','/produtos-reais/gazin/colchao-supreme-d33/padrao/22124/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22124';
-- 22123 Gazin Colchão Supreme D33 Solteiro
delete from public.product_images where product_id='real-22123' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22123';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22123',0,'/produtos-reais/gazin/colchao-supreme-d33/padrao/22123/1-quarto.svg','Gazin Colchão Supreme D33 Solteiro'),('real-22123',1,'/produtos-reais/gazin/colchao-supreme-d33/padrao/22123/2-fundo.svg','Gazin Colchão Supreme D33 Solteiro');
update public.product_images set position=position-48 where product_id='real-22123' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-supreme-d33/padrao/22123/1-quarto.svg','/produtos-reais/gazin/colchao-supreme-d33/padrao/22123/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22123';
-- 22125 Gazin Colchão Supreme D33 Solteiro
delete from public.product_images where product_id='real-22125' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22125';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22125',0,'/produtos-reais/gazin/colchao-supreme-d33/padrao/22125/1-quarto.svg','Gazin Colchão Supreme D33 Solteiro'),('real-22125',1,'/produtos-reais/gazin/colchao-supreme-d33/padrao/22125/2-fundo.svg','Gazin Colchão Supreme D33 Solteiro');
update public.product_images set position=position-48 where product_id='real-22125' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-supreme-d33/padrao/22125/1-quarto.svg','/produtos-reais/gazin/colchao-supreme-d33/padrao/22125/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22125';
-- 22126 Gazin Colchão Supreme D33 Casal
delete from public.product_images where product_id='real-22126' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22126';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22126',0,'/produtos-reais/gazin/colchao-supreme-d33/padrao/22126/1-quarto.svg','Gazin Colchão Supreme D33 Casal'),('real-22126',1,'/produtos-reais/gazin/colchao-supreme-d33/padrao/22126/2-fundo.svg','Gazin Colchão Supreme D33 Casal');
update public.product_images set position=position-48 where product_id='real-22126' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-supreme-d33/padrao/22126/1-quarto.svg','/produtos-reais/gazin/colchao-supreme-d33/padrao/22126/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22126';
-- 22127 Gazin Colchão Supreme D33 Queen
delete from public.product_images where product_id='real-22127' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22127';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22127',0,'/produtos-reais/gazin/colchao-supreme-d33/padrao/22127/1-quarto.svg','Gazin Colchão Supreme D33 Queen'),('real-22127',1,'/produtos-reais/gazin/colchao-supreme-d33/padrao/22127/2-fundo.svg','Gazin Colchão Supreme D33 Queen');
update public.product_images set position=position-48 where product_id='real-22127' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-supreme-d33/padrao/22127/1-quarto.svg','/produtos-reais/gazin/colchao-supreme-d33/padrao/22127/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22127';
-- 22134 Gazin Colchão Twins Queen
delete from public.product_images where product_id='real-22134' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22134';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22134',0,'/produtos-reais/gazin/colchao-twins/padrao/22134/1-quarto.svg','Gazin Colchão Twins Queen'),('real-22134',1,'/produtos-reais/gazin/colchao-twins/padrao/22134/2-fundo.svg','Gazin Colchão Twins Queen');
update public.product_images set position=position-48 where product_id='real-22134' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-twins/padrao/22134/1-quarto.svg','/produtos-reais/gazin/colchao-twins/padrao/22134/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22134';
-- 22133 Gazin Colchão Twins Casal
delete from public.product_images where product_id='real-22133' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22133';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22133',0,'/produtos-reais/gazin/colchao-twins/padrao/22133/1-quarto.svg','Gazin Colchão Twins Casal'),('real-22133',1,'/produtos-reais/gazin/colchao-twins/padrao/22133/2-fundo.svg','Gazin Colchão Twins Casal');
update public.product_images set position=position-48 where product_id='real-22133' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/colchao-twins/padrao/22133/1-quarto.svg','/produtos-reais/gazin/colchao-twins/padrao/22133/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22133';
-- 22030 Gazin Conjunto Box Dual Comfort Bicama Solteiro
delete from public.product_images where product_id='real-22030' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-22030';
insert into public.product_images(product_id,position,url,alt_text) values ('real-22030',0,'/produtos-reais/gazin/conjunto-box-dual-comfort-bicama/padrao/22030/1-quarto.svg','Gazin Conjunto Box Dual Comfort Bicama Solteiro'),('real-22030',1,'/produtos-reais/gazin/conjunto-box-dual-comfort-bicama/padrao/22030/2-fundo.svg','Gazin Conjunto Box Dual Comfort Bicama Solteiro');
update public.product_images set position=position-48 where product_id='real-22030' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/conjunto-box-dual-comfort-bicama/padrao/22030/1-quarto.svg','/produtos-reais/gazin/conjunto-box-dual-comfort-bicama/padrao/22030/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-22030';
-- 21049 Gazin Conjunto Box Elegance Bicama Solteiro
delete from public.product_images where product_id='real-21049' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21049';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21049',0,'/produtos-reais/gazin/conjunto-box-elegance-bicama/padrao/21049/1-quarto.svg','Gazin Conjunto Box Elegance Bicama Solteiro'),('real-21049',1,'/produtos-reais/gazin/conjunto-box-elegance-bicama/padrao/21049/2-fundo.svg','Gazin Conjunto Box Elegance Bicama Solteiro');
update public.product_images set position=position-48 where product_id='real-21049' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/conjunto-box-elegance-bicama/padrao/21049/1-quarto.svg','/produtos-reais/gazin/conjunto-box-elegance-bicama/padrao/21049/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21049';
-- 21135 Gazin Conjunto Box Ibiza Bicama Solteiro
delete from public.product_images where product_id='real-21135' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21135';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21135',0,'/produtos-reais/gazin/conjunto-box-ibiza-bicama/padrao/21135/1-quarto.svg','Gazin Conjunto Box Ibiza Bicama Solteiro'),('real-21135',1,'/produtos-reais/gazin/conjunto-box-ibiza-bicama/padrao/21135/2-fundo.svg','Gazin Conjunto Box Ibiza Bicama Solteiro');
update public.product_images set position=position-48 where product_id='real-21135' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/conjunto-box-ibiza-bicama/padrao/21135/1-quarto.svg','/produtos-reais/gazin/conjunto-box-ibiza-bicama/padrao/21135/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21135';
-- 21692 Gazin Base Box Lazzari King
delete from public.product_images where product_id='real-21692' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21692';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21692',0,'/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21692/1-quarto.svg','Gazin Base Box Lazzari King'),('real-21692',1,'/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21692/2-fundo.svg','Gazin Base Box Lazzari King');
update public.product_images set position=position-48 where product_id='real-21692' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21692/1-quarto.svg','/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21692/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21692';
-- 21691 Gazin Colchão Lazzari com Pillow King
delete from public.product_images where product_id='real-21691' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21691';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21691',0,'/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21691/1-quarto.svg','Gazin Colchão Lazzari com Pillow King'),('real-21691',1,'/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21691/2-fundo.svg','Gazin Colchão Lazzari com Pillow King');
update public.product_images set position=position-48 where product_id='real-21691' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21691/1-quarto.svg','/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21691/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21691';
-- 21282 Gazin Conjunto Lazzari com Pillow Queen
delete from public.product_images where product_id='real-21282' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21282';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21282',0,'/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21282/1-quarto.svg','Gazin Conjunto Lazzari com Pillow Queen'),('real-21282',1,'/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21282/2-fundo.svg','Gazin Conjunto Lazzari com Pillow Queen');
update public.product_images set position=position-48 where product_id='real-21282' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21282/1-quarto.svg','/produtos-reais/gazin/conjunto-lazzari-com-pillow/padrao/21282/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21282';
-- 20101 Inducol Base Box Somier Alpha Casal
delete from public.product_images where product_id='real-20101' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20101';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20101',0,'/produtos-reais/inducol/base-box-somier-alpha/padrao/20101/1-quarto.svg','Inducol Base Box Somier Alpha Casal'),('real-20101',1,'/produtos-reais/inducol/base-box-somier-alpha/padrao/20101/2-fundo.svg','Inducol Base Box Somier Alpha Casal');
update public.product_images set position=position-48 where product_id='real-20101' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/base-box-somier-alpha/padrao/20101/1-quarto.svg','/produtos-reais/inducol/base-box-somier-alpha/padrao/20101/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20101';
-- 20562 Inducol Base Box Somier Columbus Lancaster Casal
delete from public.product_images where product_id='real-20562' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20562';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20562',0,'/produtos-reais/inducol/base-box-somier-columbus-lancaster/padrao/20562/1-quarto.svg','Inducol Base Box Somier Columbus Lancaster Casal'),('real-20562',1,'/produtos-reais/inducol/base-box-somier-columbus-lancaster/padrao/20562/2-fundo.svg','Inducol Base Box Somier Columbus Lancaster Casal');
update public.product_images set position=position-48 where product_id='real-20562' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/base-box-somier-columbus-lancaster/padrao/20562/1-quarto.svg','/produtos-reais/inducol/base-box-somier-columbus-lancaster/padrao/20562/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20562';
-- 19251 Inducol Base Box Somier Columbus Casal
delete from public.product_images where product_id='real-19251' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-19251';
insert into public.product_images(product_id,position,url,alt_text) values ('real-19251',0,'/produtos-reais/inducol/base-box-somier-columbus/padrao/19251/1-quarto.svg','Inducol Base Box Somier Columbus Casal'),('real-19251',1,'/produtos-reais/inducol/base-box-somier-columbus/padrao/19251/2-fundo.svg','Inducol Base Box Somier Columbus Casal');
update public.product_images set position=position-48 where product_id='real-19251' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/base-box-somier-columbus/padrao/19251/1-quarto.svg','/produtos-reais/inducol/base-box-somier-columbus/padrao/19251/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-19251';
-- 20821 Inducol Base Box Somier Dundee Casal
delete from public.product_images where product_id='real-20821' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20821';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20821',0,'/produtos-reais/inducol/base-box-somier-dundee/padrao/20821/1-quarto.svg','Inducol Base Box Somier Dundee Casal'),('real-20821',1,'/produtos-reais/inducol/base-box-somier-dundee/padrao/20821/2-fundo.svg','Inducol Base Box Somier Dundee Casal');
update public.product_images set position=position-48 where product_id='real-20821' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/base-box-somier-dundee/padrao/20821/1-quarto.svg','/produtos-reais/inducol/base-box-somier-dundee/padrao/20821/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20821';
-- 20820 Inducol Base Box Somier Dundee Solteiro
delete from public.product_images where product_id='real-20820' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20820';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20820',0,'/produtos-reais/inducol/base-box-somier-dundee/padrao/20820/1-quarto.svg','Inducol Base Box Somier Dundee Solteiro'),('real-20820',1,'/produtos-reais/inducol/base-box-somier-dundee/padrao/20820/2-fundo.svg','Inducol Base Box Somier Dundee Solteiro');
update public.product_images set position=position-48 where product_id='real-20820' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/base-box-somier-dundee/padrao/20820/1-quarto.svg','/produtos-reais/inducol/base-box-somier-dundee/padrao/20820/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20820';
-- 20822 Inducol Base Box Somier Dundee Solteiro
delete from public.product_images where product_id='real-20822' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20822';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20822',0,'/produtos-reais/inducol/base-box-somier-dundee/padrao/20822/1-quarto.svg','Inducol Base Box Somier Dundee Solteiro'),('real-20822',1,'/produtos-reais/inducol/base-box-somier-dundee/padrao/20822/2-fundo.svg','Inducol Base Box Somier Dundee Solteiro');
update public.product_images set position=position-48 where product_id='real-20822' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/base-box-somier-dundee/padrao/20822/1-quarto.svg','/produtos-reais/inducol/base-box-somier-dundee/padrao/20822/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20822';
-- 21619 Inducol Base Box Somier Dundee Solteiro
delete from public.product_images where product_id='real-21619' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21619';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21619',0,'/produtos-reais/inducol/base-box-somier-dundee/padrao/21619/1-quarto.svg','Inducol Base Box Somier Dundee Solteiro'),('real-21619',1,'/produtos-reais/inducol/base-box-somier-dundee/padrao/21619/2-fundo.svg','Inducol Base Box Somier Dundee Solteiro');
update public.product_images set position=position-48 where product_id='real-21619' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/base-box-somier-dundee/padrao/21619/1-quarto.svg','/produtos-reais/inducol/base-box-somier-dundee/padrao/21619/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21619';
-- 21613 Inducol Colchão Dream Hisupport MFP Casal
delete from public.product_images where product_id='real-21613' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21613';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21613',0,'/produtos-reais/inducol/colchao-dream-hisupport-mfp/padrao/21613/1-quarto.svg','Inducol Colchão Dream Hisupport MFP Casal'),('real-21613',1,'/produtos-reais/inducol/colchao-dream-hisupport-mfp/padrao/21613/2-fundo.svg','Inducol Colchão Dream Hisupport MFP Casal');
update public.product_images set position=position-48 where product_id='real-21613' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/colchao-dream-hisupport-mfp/padrao/21613/1-quarto.svg','/produtos-reais/inducol/colchao-dream-hisupport-mfp/padrao/21613/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21613';
-- 21614 Inducol Colchão Dream Hisupport MFP Queen
delete from public.product_images where product_id='real-21614' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21614';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21614',0,'/produtos-reais/inducol/colchao-dream-hisupport-mfp/padrao/21614/1-quarto.svg','Inducol Colchão Dream Hisupport MFP Queen'),('real-21614',1,'/produtos-reais/inducol/colchao-dream-hisupport-mfp/padrao/21614/2-fundo.svg','Inducol Colchão Dream Hisupport MFP Queen');
update public.product_images set position=position-48 where product_id='real-21614' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/colchao-dream-hisupport-mfp/padrao/21614/1-quarto.svg','/produtos-reais/inducol/colchao-dream-hisupport-mfp/padrao/21614/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21614';
-- 21612 Inducol Colchão Dream Hisupport MFP Solteiro
delete from public.product_images where product_id='real-21612' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21612';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21612',0,'/produtos-reais/inducol/colchao-dream-hisupport-mfp/padrao/21612/1-quarto.svg','Inducol Colchão Dream Hisupport MFP Solteiro'),('real-21612',1,'/produtos-reais/inducol/colchao-dream-hisupport-mfp/padrao/21612/2-fundo.svg','Inducol Colchão Dream Hisupport MFP Solteiro');
update public.product_images set position=position-48 where product_id='real-21612' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/colchao-dream-hisupport-mfp/padrao/21612/1-quarto.svg','/produtos-reais/inducol/colchao-dream-hisupport-mfp/padrao/21612/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21612';
-- 19250 Inducol Colchão Frankfurt SoftGel com Pillow Casal
delete from public.product_images where product_id='real-19250' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-19250';
insert into public.product_images(product_id,position,url,alt_text) values ('real-19250',0,'/produtos-reais/inducol/colchao-frankfurt-softgel-com-pillow/padrao/19250/1-quarto.svg','Inducol Colchão Frankfurt SoftGel com Pillow Casal'),('real-19250',1,'/produtos-reais/inducol/colchao-frankfurt-softgel-com-pillow/padrao/19250/2-fundo.svg','Inducol Colchão Frankfurt SoftGel com Pillow Casal');
update public.product_images set position=position-48 where product_id='real-19250' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/colchao-frankfurt-softgel-com-pillow/padrao/19250/1-quarto.svg','/produtos-reais/inducol/colchao-frankfurt-softgel-com-pillow/padrao/19250/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-19250';
-- 21616 Inducol Colchão Frankfurt SoftGel com Pillow King
delete from public.product_images where product_id='real-21616' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21616';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21616',0,'/produtos-reais/inducol/colchao-frankfurt-softgel-com-pillow/padrao/21616/1-quarto.svg','Inducol Colchão Frankfurt SoftGel com Pillow King'),('real-21616',1,'/produtos-reais/inducol/colchao-frankfurt-softgel-com-pillow/padrao/21616/2-fundo.svg','Inducol Colchão Frankfurt SoftGel com Pillow King');
update public.product_images set position=position-48 where product_id='real-21616' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/colchao-frankfurt-softgel-com-pillow/padrao/21616/1-quarto.svg','/produtos-reais/inducol/colchao-frankfurt-softgel-com-pillow/padrao/21616/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21616';
-- 21864 Inducol Colchão Smile Soft Gel Casal
delete from public.product_images where product_id='real-21864' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21864';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21864',0,'/produtos-reais/inducol/colchao-smile-soft-gel/padrao/21864/1-quarto.svg','Inducol Colchão Smile Soft Gel Casal'),('real-21864',1,'/produtos-reais/inducol/colchao-smile-soft-gel/padrao/21864/2-fundo.svg','Inducol Colchão Smile Soft Gel Casal');
update public.product_images set position=position-48 where product_id='real-21864' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/colchao-smile-soft-gel/padrao/21864/1-quarto.svg','/produtos-reais/inducol/colchao-smile-soft-gel/padrao/21864/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21864';
-- 21865 Inducol Colchão Smile Soft Gel Queen
delete from public.product_images where product_id='real-21865' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21865';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21865',0,'/produtos-reais/inducol/colchao-smile-soft-gel/padrao/21865/1-quarto.svg','Inducol Colchão Smile Soft Gel Queen'),('real-21865',1,'/produtos-reais/inducol/colchao-smile-soft-gel/padrao/21865/2-fundo.svg','Inducol Colchão Smile Soft Gel Queen');
update public.product_images set position=position-48 where product_id='real-21865' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/inducol/colchao-smile-soft-gel/padrao/21865/1-quarto.svg','/produtos-reais/inducol/colchao-smile-soft-gel/padrao/21865/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21865';
-- 21618 King Koil Base Box Somier We Amethist Solteiro
delete from public.product_images where product_id='real-21618' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21618';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21618',0,'/produtos-reais/king-koil/base-box-somier-we-amethist/padrao/21618/1-quarto.svg','King Koil Base Box Somier We Amethist Solteiro'),('real-21618',1,'/produtos-reais/king-koil/base-box-somier-we-amethist/padrao/21618/2-fundo.svg','King Koil Base Box Somier We Amethist Solteiro');
update public.product_images set position=position-48 where product_id='real-21618' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/king-koil/base-box-somier-we-amethist/padrao/21618/1-quarto.svg','/produtos-reais/king-koil/base-box-somier-we-amethist/padrao/21618/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21618';
-- 20718 King Koil Base Box Somier XL Black Casal
delete from public.product_images where product_id='real-20718' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20718';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20718',0,'/produtos-reais/king-koil/base-box-somier-xl-black/padrao/20718/1-quarto.svg','King Koil Base Box Somier XL Black Casal'),('real-20718',1,'/produtos-reais/king-koil/base-box-somier-xl-black/padrao/20718/2-fundo.svg','King Koil Base Box Somier XL Black Casal');
update public.product_images set position=position-48 where product_id='real-20718' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/king-koil/base-box-somier-xl-black/padrao/20718/1-quarto.svg','/produtos-reais/king-koil/base-box-somier-xl-black/padrao/20718/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20718';
-- 20631 King Koil Base Box Victória A-19 Queen
delete from public.product_images where product_id='real-20631' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20631';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20631',0,'/produtos-reais/king-koil/base-box-victoria-a-19/padrao/20631/1-quarto.svg','King Koil Base Box Victória A-19 Queen'),('real-20631',1,'/produtos-reais/king-koil/base-box-victoria-a-19/padrao/20631/2-fundo.svg','King Koil Base Box Victória A-19 Queen');
update public.product_images set position=position-48 where product_id='real-20631' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/king-koil/base-box-victoria-a-19/padrao/20631/1-quarto.svg','/produtos-reais/king-koil/base-box-victoria-a-19/padrao/20631/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20631';
-- 21367 King Koil Cama Ajustável Solteiro
delete from public.product_images where product_id='real-21367' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21367';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21367',0,'/produtos-reais/king-koil/cama-ajustavel/padrao/21367/1-quarto.svg','King Koil Cama Ajustável Solteiro'),('real-21367',1,'/produtos-reais/king-koil/cama-ajustavel/padrao/21367/2-fundo.svg','King Koil Cama Ajustável Solteiro');
update public.product_images set position=position-48 where product_id='real-21367' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/king-koil/cama-ajustavel/padrao/21367/1-quarto.svg','/produtos-reais/king-koil/cama-ajustavel/padrao/21367/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21367';
-- 21368 King Koil Colchão Ergopedic Natural Latex Solteiro
delete from public.product_images where product_id='real-21368' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21368';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21368',0,'/produtos-reais/king-koil/colchao-ergopedic-natural-latex/padrao/21368/1-quarto.svg','King Koil Colchão Ergopedic Natural Latex Solteiro'),('real-21368',1,'/produtos-reais/king-koil/colchao-ergopedic-natural-latex/padrao/21368/2-fundo.svg','King Koil Colchão Ergopedic Natural Latex Solteiro');
update public.product_images set position=position-48 where product_id='real-21368' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/king-koil/colchao-ergopedic-natural-latex/padrao/21368/1-quarto.svg','/produtos-reais/king-koil/colchao-ergopedic-natural-latex/padrao/21368/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21368';
-- 20632 King Koil Colchão Victória Linen Vitalise Queen
delete from public.product_images where product_id='real-20632' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-20632';
insert into public.product_images(product_id,position,url,alt_text) values ('real-20632',0,'/produtos-reais/king-koil/colchao-victoria-linen-vitalise/padrao/20632/1-quarto.svg','King Koil Colchão Victória Linen Vitalise Queen'),('real-20632',1,'/produtos-reais/king-koil/colchao-victoria-linen-vitalise/padrao/20632/2-fundo.svg','King Koil Colchão Victória Linen Vitalise Queen');
update public.product_images set position=position-48 where product_id='real-20632' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/king-koil/colchao-victoria-linen-vitalise/padrao/20632/1-quarto.svg','/produtos-reais/king-koil/colchao-victoria-linen-vitalise/padrao/20632/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-20632';
-- 21552 King Koil Conjunto Box XL Black Maxforce Pro King
delete from public.product_images where product_id='real-21552' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21552';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21552',0,'/produtos-reais/king-koil/conjunto-box-xl-black-maxforce-pro/padrao/21552/1-quarto.svg','King Koil Conjunto Box XL Black Maxforce Pro King'),('real-21552',1,'/produtos-reais/king-koil/conjunto-box-xl-black-maxforce-pro/padrao/21552/2-fundo.svg','King Koil Conjunto Box XL Black Maxforce Pro King');
update public.product_images set position=position-48 where product_id='real-21552' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/king-koil/conjunto-box-xl-black-maxforce-pro/padrao/21552/1-quarto.svg','/produtos-reais/king-koil/conjunto-box-xl-black-maxforce-pro/padrao/21552/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21552';
-- 21103 King Koil Conjunto Box XL Black Maxforce Pro Queen
delete from public.product_images where product_id='real-21103' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21103';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21103',0,'/produtos-reais/king-koil/conjunto-box-xl-black-maxforce-pro/padrao/21103/1-quarto.svg','King Koil Conjunto Box XL Black Maxforce Pro Queen'),('real-21103',1,'/produtos-reais/king-koil/conjunto-box-xl-black-maxforce-pro/padrao/21103/2-fundo.svg','King Koil Conjunto Box XL Black Maxforce Pro Queen');
update public.product_images set position=position-48 where product_id='real-21103' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/king-koil/conjunto-box-xl-black-maxforce-pro/padrao/21103/1-quarto.svg','/produtos-reais/king-koil/conjunto-box-xl-black-maxforce-pro/padrao/21103/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21103';
-- 21756 Pikolin Conjunto Box Balance Cross System Queen
delete from public.product_images where product_id='real-21756' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21756';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21756',0,'/produtos-reais/pikolin/conjunto-box-balance-cross-system/padrao/21756/1-quarto.svg','Pikolin Conjunto Box Balance Cross System Queen'),('real-21756',1,'/produtos-reais/pikolin/conjunto-box-balance-cross-system/padrao/21756/2-fundo.svg','Pikolin Conjunto Box Balance Cross System Queen');
update public.product_images set position=position-48 where product_id='real-21756' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/pikolin/conjunto-box-balance-cross-system/padrao/21756/1-quarto.svg','/produtos-reais/pikolin/conjunto-box-balance-cross-system/padrao/21756/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21756';
-- 21698 Pikolin Conjunto Box Bold Cross System Queen
delete from public.product_images where product_id='real-21698' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21698';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21698',0,'/produtos-reais/pikolin/conjunto-box-bold-cross-system/padrao/21698/1-quarto.svg','Pikolin Conjunto Box Bold Cross System Queen'),('real-21698',1,'/produtos-reais/pikolin/conjunto-box-bold-cross-system/padrao/21698/3-fundo.svg','Pikolin Conjunto Box Bold Cross System Queen');
update public.product_images set position=position-48 where product_id='real-21698' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/pikolin/conjunto-box-bold-cross-system/padrao/21698/1-quarto.svg','/produtos-reais/pikolin/conjunto-box-bold-cross-system/padrao/21698/3-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21698';
-- 21697 Pikolin Conjunto Box Bold Cross System King
delete from public.product_images where product_id='real-21697' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21697';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21697',0,'/produtos-reais/pikolin/conjunto-box-bold-cross-system/padrao/21697/1-quarto.svg','Pikolin Conjunto Box Bold Cross System King'),('real-21697',1,'/produtos-reais/pikolin/conjunto-box-bold-cross-system/padrao/21697/3-fundo.svg','Pikolin Conjunto Box Bold Cross System King');
update public.product_images set position=position-48 where product_id='real-21697' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/pikolin/conjunto-box-bold-cross-system/padrao/21697/1-quarto.svg','/produtos-reais/pikolin/conjunto-box-bold-cross-system/padrao/21697/3-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21697';
-- 21701 Pikolin Conjunto Box Bold Cross System Casal
delete from public.product_images where product_id='real-21701' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21701';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21701',0,'/produtos-reais/pikolin/conjunto-box-bold-cross-system/padrao/21701/1-quarto.svg','Pikolin Conjunto Box Bold Cross System Casal'),('real-21701',1,'/produtos-reais/pikolin/conjunto-box-bold-cross-system/padrao/21701/3-fundo.svg','Pikolin Conjunto Box Bold Cross System Casal');
update public.product_images set position=position-48 where product_id='real-21701' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/pikolin/conjunto-box-bold-cross-system/padrao/21701/1-quarto.svg','/produtos-reais/pikolin/conjunto-box-bold-cross-system/padrao/21701/3-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21701';
-- 21151 Probom Conjunto Box Master com Pillow King
delete from public.product_images where product_id='real-21151' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21151';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21151',0,'/produtos-reais/probom/conjunto-box-master-com-pillow/padrao/21151/1-quarto.svg','Probom Conjunto Box Master com Pillow King'),('real-21151',1,'/produtos-reais/probom/conjunto-box-master-com-pillow/padrao/21151/2-fundo.svg','Probom Conjunto Box Master com Pillow King');
update public.product_images set position=position-48 where product_id='real-21151' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/probom/conjunto-box-master-com-pillow/padrao/21151/1-quarto.svg','/produtos-reais/probom/conjunto-box-master-com-pillow/padrao/21151/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21151';
-- 21150 Probom Conjunto Box Master com Pillow Queen
delete from public.product_images where product_id='real-21150' and url like '%/padrao/%';
update public.product_images set position=position+50 where product_id='real-21150';
insert into public.product_images(product_id,position,url,alt_text) values ('real-21150',0,'/produtos-reais/probom/conjunto-box-master-com-pillow/padrao/21150/1-quarto.svg','Probom Conjunto Box Master com Pillow Queen'),('real-21150',1,'/produtos-reais/probom/conjunto-box-master-com-pillow/padrao/21150/2-fundo.svg','Probom Conjunto Box Master com Pillow Queen');
update public.product_images set position=position-48 where product_id='real-21150' and position>=50;
update public.products set published_snapshot=jsonb_set(published_snapshot,'{images}',jsonb_build_array('/produtos-reais/probom/conjunto-box-master-com-pillow/padrao/21150/1-quarto.svg','/produtos-reais/probom/conjunto-box-master-com-pillow/padrao/21150/2-fundo.svg') || coalesce((select jsonb_agg(u order by ord) from jsonb_array_elements_text(published_snapshot->'images') with ordinality as t(u,ord) where u not like '%/padrao/%'),'[]'::jsonb)),updated_at=now() where id='real-21150';
commit;
