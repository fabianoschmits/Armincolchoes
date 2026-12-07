-- Estoque transacional + armazenamento de imagens, separados do catálogo de teste.
begin;
create function public.adjust_stock(p_product_id text,p_delta integer,p_reason text,p_new_price numeric default null)
returns table(new_stock integer,new_price numeric)
language plpgsql security definer set search_path='' as $$
declare
 item public.products%rowtype;
 next_stock integer;
 next_price numeric(12,2);
begin
 if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
 if p_delta is null or p_delta=0 then raise exception 'Quantidade inválida'; end if;
 if p_reason is null or length(btrim(p_reason))=0 or length(p_reason)>300 then raise exception 'Motivo inválido'; end if;
 if p_new_price is not null and (p_new_price<=0 or p_new_price>9999999999.99) then raise exception 'Preço inválido'; end if;
 select * into item from public.products p where p.id=p_product_id for update;
 if not found then raise exception 'Produto não encontrado'; end if;
 next_stock:=item.stock+p_delta;
 if next_stock<0 then raise exception 'Quantidade superior ao estoque'; end if;
 if item.stock=0 and next_stock>0 and p_new_price is null then raise exception 'Informe novo preço para repor estoque zerado'; end if;
 next_price:=coalesce(p_new_price,item.price);
 if next_stock>0 and next_price is null then raise exception 'Preço obrigatório'; end if;
 update public.products p set stock=next_stock,price=next_price,old_price=case when p.old_price>next_price then p.old_price else null end where p.id=p_product_id;
 insert into public.stock_movements(product_id,actor_id,delta,previous_stock,new_stock,previous_price,new_price,reason)
 values(p_product_id,auth.uid(),p_delta,item.stock,next_stock,item.price,next_price,btrim(p_reason));
 return query select next_stock,next_price::numeric;
end;
$$;
revoke all on function public.adjust_stock(text,integer,text,numeric) from public,anon,authenticated;
grant execute on function public.adjust_stock(text,integer,text,numeric) to authenticated;
-- Imagens de rascunho privadas. Bucket público somente para imagens autorizadas de anúncios publicados.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('armin-drafts','armin-drafts',false,8388608,array['image/jpeg','image/png','image/webp']),
 ('armin-products','armin-products',true,8388608,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
create policy armin_storage_staff_select on storage.objects for select to authenticated using(bucket_id in ('armin-drafts','armin-products') and public.is_staff());
create policy armin_storage_staff_insert on storage.objects for insert to authenticated with check(bucket_id in ('armin-drafts','armin-products') and public.is_staff());
create policy armin_storage_staff_update on storage.objects for update to authenticated using(bucket_id in ('armin-drafts','armin-products') and public.is_staff()) with check(bucket_id in ('armin-drafts','armin-products') and public.is_staff());
create policy armin_storage_staff_delete on storage.objects for delete to authenticated using(bucket_id in ('armin-drafts','armin-products') and public.is_staff());
commit;
