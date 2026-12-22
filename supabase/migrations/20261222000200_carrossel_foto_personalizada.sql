-- Foto personalizada nos slides do carrossel que nao sao anuncios
-- (principal, redes sociais e exclusivos), 2026-12-22.
-- O bucket armin-products ja e publico (leitura pelo endereco publico,
-- que e o image_url salvo no slide); aqui a equipe ativa ganha apenas
-- o envio para a pasta carrossel/, com nome uuid e extensao de imagem.
begin;

drop policy if exists armin_carousel_staff_insert on storage.objects;
create policy armin_carousel_staff_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'armin-products'
    and public.is_staff()
    and name ~* '^carrossel/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
  );

-- Equipe ativa tambem apaga foto da pasta carrossel/ (troca/limpeza),
-- sem tocar em nenhuma outra pasta do bucket.
drop policy if exists armin_carousel_staff_delete on storage.objects;
create policy armin_carousel_staff_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'armin-products'
    and public.is_staff()
    and name ~* '^carrossel/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
  );

-- Leitura para a equipe na mesma pasta: o envio retorna o objeto criado
-- e, sem politica de SELECT, o banco recusa esse retorno.
drop policy if exists armin_carousel_staff_select on storage.objects;
create policy armin_carousel_staff_select
  on storage.objects for select to authenticated
  using (
    bucket_id = 'armin-products'
    and public.is_staff()
    and name ~* '^carrossel/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
  );

insert into supabase_migrations.schema_migrations(version,name)
values ('20261222000200','carrossel_foto_personalizada')
on conflict (version) do nothing;

commit;
