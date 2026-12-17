-- EXECUTADA em producao em 2026-12-17 (Management API, projeto ArminColchoes);
-- verificados os 15 indices em pg_indexes. Tabelas com <400 linhas.
-- Auditoria 2026-12-17 (Frente C): indices para chaves estrangeiras sem indice
-- de apoio (exclusao/atualizacao do pai e consultas por FK faziam seq scan).
-- Somente CREATE INDEX IF NOT EXISTS: nao altera dados nem comportamento.
-- Tabelas pequenas; lock de escrita breve. Nao usar CONCURRENTLY aqui para a
-- migration poder rodar em transacao e ser idempotente.
begin;
create index if not exists products_deleted_by_idx on public.products(deleted_by);
create index if not exists stock_movements_actor_idx on public.stock_movements(actor_id);
create index if not exists customer_favorites_product_idx on public.customer_favorites(product_id);
create index if not exists order_items_product_idx on public.order_items(product_id);
create index if not exists staff_audit_actor_idx on public.staff_audit(actor_id,created_at desc);
create index if not exists staff_audit_subject_idx on public.staff_audit(subject_id,created_at desc);
create index if not exists staff_contact_audit_actor_idx on public.staff_contact_audit(actor_id,occurred_at desc);
create index if not exists staff_contact_audit_subject_idx on public.staff_contact_audit(subject_id,occurred_at desc);
create index if not exists product_groups_created_by_idx on public.product_groups(created_by);
create index if not exists delivery_regions_updated_by_idx on public.delivery_regions(updated_by);
create index if not exists store_settings_updated_by_idx on public.store_settings(updated_by);
create index if not exists catalog_collection_items_product_idx on public.catalog_collection_items(product_id);
create index if not exists catalog_events_collection_idx on public.catalog_events(collection_id,occurred_at);
create index if not exists catalog_events_seller_idx on public.catalog_events(seller_id,occurred_at);
-- product_audit.product_id nao e FK (historico sobrevive a exclusao), mas o
-- painel consulta o historico por produto.
create index if not exists product_audit_product_idx on public.product_audit(product_id,occurred_at desc);
commit;
