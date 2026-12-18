-- Parcelamento divulgado da loja: 10x sem juros em todo o site.
-- O teto antigo estava em 12 no banco e aparecia nos anuncios/TV.
begin;
update public.store_settings set max_installments = 10 where max_installments > 10;
alter table public.store_settings drop constraint if exists store_settings_max_installments_check;
alter table public.store_settings add constraint store_settings_max_installments_check check (max_installments between 1 and 10);
alter table public.store_settings alter column max_installments set default 10;
update public.store_settings set surcharge_notice = 'Parcelamento em até 10x sem juros. Confirmar valor e parcelas com o vendedor.' where surcharge_notice ilike '%acréscimo%';
commit;
