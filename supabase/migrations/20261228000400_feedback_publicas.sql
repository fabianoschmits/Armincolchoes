-- Avaliacoes publicas no site (2026-12-28).
-- O cliente autoriza na tela "Como foi pra voce?" (opcao ja marcada, ele
-- pode desmarcar). Autorizou, publica automaticamente na secao da pagina
-- principal e em /avaliacoes. A equipe pode retirar do site no painel;
-- retirar nao apaga a avaliacao nem avisa o cliente. Telefone nunca sai.
begin;

alter table public.customer_feedback
  add column if not exists publish_consent boolean not null default false,
  add column if not exists published_at timestamptz,
  add column if not exists publication_removed_at timestamptz,
  add column if not exists publication_removed_by uuid references auth.users(id) on delete set null;

create index if not exists customer_feedback_published_idx
  on public.customer_feedback(published_at desc)
  where published_at is not null;

-- Envio publico: igual ao anterior, mais a autorizacao de publicar.
-- Autorizada entra publicada na hora; sem autorizacao fica so interna.
create or replace function public.submit_customer_feedback(p_feedback jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_rating integer;
  v_reasons text[];
  v_key text;
  v_kind text;
  v_staff uuid;
  v_profile uuid;
  v_name text := '';
  v_role text := null;
  v_phone text;
  v_consent boolean;
  v_publish boolean;
  v_id uuid;
begin
  if jsonb_typeof(p_feedback) is distinct from 'object'
     or exists(select 1 from jsonb_object_keys(p_feedback) k where k not in
       ('rating','reasons','comment','person_key','customer_name',
        'customer_phone','contact_consent','publish_consent','source')) then
    raise exception 'Avaliacao invalida' using errcode='22023';
  end if;
  v_rating := (p_feedback->>'rating')::integer;
  if v_rating not in (1,2,4,5) then
    raise exception 'Nota invalida' using errcode='22023';
  end if;
  select coalesce(array_agg(distinct r), '{}') into v_reasons
    from jsonb_array_elements_text(coalesce(p_feedback->'reasons','[]'::jsonb)) r
   where r in ('Atendimento','Produto','Preço e condições','Entrega',
               'Montagem','Prazo','Pós-venda','Outro');
  if jsonb_typeof(coalesce(p_feedback->'reasons','[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_feedback->'reasons','[]'::jsonb)) > 8
     or char_length(coalesce(p_feedback->>'comment','')) > 500
     or char_length(btrim(coalesce(p_feedback->>'customer_name',''))) > 100
     or coalesce(p_feedback->>'source','site') not in ('site','balcao','entrega','whatsapp')
     or jsonb_typeof(coalesce(p_feedback->'publish_consent','false'::jsonb)) <> 'boolean' then
    raise exception 'Avaliacao invalida' using errcode='22023';
  end if;
  v_consent := coalesce((p_feedback->>'contact_consent')::boolean, false);
  v_publish := coalesce((p_feedback->>'publish_consent')::boolean, false);
  v_phone := case when v_consent
    then regexp_replace(coalesce(p_feedback->>'customer_phone',''), '[^0-9+() -]', '', 'g')
    else '' end;
  if char_length(v_phone) > 30 then
    raise exception 'Telefone invalido' using errcode='22023';
  end if;
  v_key := coalesce(p_feedback->>'person_key','');
  if v_key <> '' then
    if v_key ~ '^staff:[0-9a-f-]{36}$' then
      v_kind := 'staff'; v_staff := substring(v_key from 7)::uuid; v_role := 'vendedor';
      select coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'),''),'Vendedor')
        into v_name
        from public.staff s join auth.users u on u.id=s.user_id
       where s.user_id=v_staff and s.active and s.sales_contact;
    elsif v_key ~ '^profile:[0-9a-f-]{36}$' then
      v_kind := 'profile'; v_profile := substring(v_key from 9)::uuid;
      select f.name, f.role into v_name, v_role
        from public.feedback_people f where f.id=v_profile and f.active;
    else
      raise exception 'Pessoa invalida' using errcode='22023';
    end if;
    if v_name is null or v_name='' then
      raise exception 'Pessoa nao encontrada' using errcode='22023';
    end if;
  end if;
  insert into public.customer_feedback
    (rating, reasons, comment, person_kind, staff_user_id, profile_id,
     person_name, person_role, customer_name, customer_phone,
     contact_consent, publish_consent, published_at, source)
  values
    (v_rating, v_reasons, regexp_replace(regexp_replace(btrim(coalesce(p_feedback->>'comment','')), '<[^>]*>', '', 'g'), '\s+', ' ', 'g'),
     v_kind, v_staff, v_profile, coalesce(v_name,''), v_role,
     btrim(coalesce(p_feedback->>'customer_name','')), v_phone,
     v_consent, v_publish, case when v_publish then now() end,
     coalesce(p_feedback->>'source','site'))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.submit_customer_feedback(jsonb) from public, anon, authenticated;
grant execute on function public.submit_customer_feedback(jsonb) to service_role;

-- Lista publica: somente autorizadas e publicadas. Sai so o primeiro nome
-- (ou "Cliente da Eletro Armin" no anonimo); telefone nunca sai.
create or replace function public.feedback_public_list(p_limit integer default 50)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'average', (select round(avg(rating)::numeric,1) from public.customer_feedback
                 where publish_consent and published_at is not null),
    'count', (select count(*) from public.customer_feedback
               where publish_consent and published_at is not null),
    'reviews', coalesce((
      select jsonb_agg(r order by r.published_at desc) from (
        select rating, reasons, comment,
               case when btrim(customer_name)=''
                    then 'Cliente da Eletro Armin'
                    else split_part(btrim(customer_name),' ',1) end as customer_name,
               person_name, person_role, created_at, published_at
          from public.customer_feedback
         where publish_consent and published_at is not null
         order by published_at desc
         limit least(greatest(coalesce(p_limit,50),1),100)
      ) r), '[]'::jsonb));
$$;
revoke all on function public.feedback_public_list(integer) from public, anon, authenticated;
grant execute on function public.feedback_public_list(integer) to service_role;

-- Equipe ativa publica de novo ou retira do site. Sem autorizacao do
-- cliente, ninguem publica. Retirar mantem a avaliacao no painel.
create or replace function public.staff_set_feedback_published(p_id uuid, p_published boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_row public.customer_feedback;
begin
  if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_published is null then raise exception 'Publicacao invalida' using errcode='22023'; end if;
  update public.customer_feedback
     set published_at=case when p_published then now() else null end,
         publication_removed_at=case when p_published then null else now() end,
         publication_removed_by=case when p_published then null else auth.uid() end,
         updated_at=now()
   where id=p_id and (not p_published or publish_consent)
  returning * into v_row;
  if not found then
    raise exception 'Avaliacao nao encontrada ou sem autorizacao para publicar' using errcode='22023';
  end if;
  return to_jsonb(v_row);
end $$;
revoke all on function public.staff_set_feedback_published(uuid,boolean) from public, anon, authenticated;
grant execute on function public.staff_set_feedback_published(uuid,boolean) to authenticated;


-- Limite e seguranca da criacao: comentario ate 500 caracteres no banco.
alter table public.customer_feedback drop constraint if exists customer_feedback_comment_check;
alter table public.customer_feedback add constraint customer_feedback_comment_check check (char_length(comment) <= 500);

insert into supabase_migrations.schema_migrations(version,name)
values ('20261228000400','feedback_publicas')
on conflict (version) do nothing;

commit;
