-- Feedback de clientes "Como foi pra voce?" (2026-12-28).
-- Sem premios e sem raspadinha: o cliente avalia a loja e, se quiser,
-- uma pessoa (vendedor com acesso ao painel marcado como contato de venda,
-- ou perfil so de feedback: vendedor interno, motorista, ajudante).
-- Todos os vendedores ativos com acesso ao painel veem TODAS as avaliacoes.
-- Perfis so de feedback nao tem login nem acesso ao painel.
-- O publico nunca le avaliacao: so insere pela API (service_role) e ve a
-- lista de pessoas ativas para escolher.
begin;

create table public.feedback_people (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 100),
  role text not null check (role in ('vendedor','motorista','ajudante')),
  active boolean not null default true,
  sort_order integer not null default 0 check (sort_order between 0 and 999),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.customer_feedback (
  id uuid primary key default gen_random_uuid(),
  rating smallint not null check (rating in (1,2,4,5)),
  reasons text[] not null default '{}' check (cardinality(reasons) <= 8),
  comment text not null default '' check (char_length(comment) <= 1000),
  person_kind text check (person_kind in ('staff','profile')),
  staff_user_id uuid references auth.users(id) on delete set null,
  profile_id uuid references public.feedback_people(id) on delete set null,
  person_name text not null default '' check (char_length(person_name) <= 100),
  person_role text check (person_role in ('vendedor','motorista','ajudante')),
  customer_name text not null default '' check (char_length(customer_name) <= 100),
  customer_phone text not null default '' check (char_length(customer_phone) <= 30),
  contact_consent boolean not null default false,
  status text not null default 'nova' check (status in ('nova','vista','resolvida')),
  assigned_to uuid references auth.users(id) on delete set null,
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  source text not null default 'site' check (source in ('site','balcao','entrega','whatsapp')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((person_kind is null and staff_user_id is null and profile_id is null)
      or (person_kind='staff' and staff_user_id is not null and profile_id is null)
      or (person_kind='profile' and profile_id is not null and staff_user_id is null)),
  check (contact_consent or customer_phone='')
);
create index customer_feedback_created_idx on public.customer_feedback(created_at desc);
create index customer_feedback_status_idx on public.customer_feedback(status, created_at desc);
create index customer_feedback_person_idx on public.customer_feedback(person_role, created_at desc);

alter table public.feedback_people enable row level security;
alter table public.customer_feedback enable row level security;
revoke all on public.feedback_people, public.customer_feedback from public, anon, authenticated;
-- Equipe ativa le tudo (todas as avaliacoes, de todos); inativa nao le nada.
grant select on public.feedback_people, public.customer_feedback to authenticated;
create policy feedback_people_staff_read on public.feedback_people
  for select to authenticated using (public.is_staff());
create policy customer_feedback_staff_read on public.customer_feedback
  for select to authenticated using (public.is_staff());

-- Lista publica de pessoas para o cliente escolher (so nome e funcao).
-- Vendedor com acesso: conta ativa marcada como contato de venda
-- (o admin sem essa marca, como o Fabiano, nao aparece).
create function public.feedback_people_public()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(p order by p.sort_order, p.name), '[]'::jsonb) from (
    select 'staff:'||s.user_id::text as key,
           coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'),''),'Vendedor') as name,
           'vendedor'::text as role, 0 as sort_order
      from public.staff s join auth.users u on u.id=s.user_id
     where s.active and s.sales_contact
    union all
    select 'profile:'||f.id::text, f.name, f.role, 10+f.sort_order
      from public.feedback_people f where f.active
  ) p;
$$;
revoke all on function public.feedback_people_public() from public, anon, authenticated;
grant execute on function public.feedback_people_public() to service_role;

-- Envio publico: chamado somente pela API do site (service_role), que ja
-- aplica limite por endereco. Aqui valida tudo de novo e confere que a
-- pessoa escolhida existe e esta ativa; nome/funcao ficam gravados como
-- estavam no dia, mesmo se o perfil for desativado depois.
create function public.submit_customer_feedback(p_feedback jsonb)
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
  v_id uuid;
begin
  if jsonb_typeof(p_feedback) is distinct from 'object'
     or exists(select 1 from jsonb_object_keys(p_feedback) k where k not in
       ('rating','reasons','comment','person_key','customer_name',
        'customer_phone','contact_consent','source')) then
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
     or char_length(coalesce(p_feedback->>'comment','')) > 1000
     or char_length(btrim(coalesce(p_feedback->>'customer_name',''))) > 100
     or coalesce(p_feedback->>'source','site') not in ('site','balcao','entrega','whatsapp') then
    raise exception 'Avaliacao invalida' using errcode='22023';
  end if;
  v_consent := coalesce((p_feedback->>'contact_consent')::boolean, false);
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
     contact_consent, source)
  values
    (v_rating, v_reasons, btrim(coalesce(p_feedback->>'comment','')),
     v_kind, v_staff, v_profile, coalesce(v_name,''), v_role,
     btrim(coalesce(p_feedback->>'customer_name','')), v_phone,
     v_consent, coalesce(p_feedback->>'source','site'))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.submit_customer_feedback(jsonb) from public, anon, authenticated;
grant execute on function public.submit_customer_feedback(jsonb) to service_role;

-- Cadastro de perfil so de feedback: somente admin, na area da equipe.
-- Desativar nao apaga o historico de avaliacoes da pessoa.
create function public.admin_save_feedback_person(p_person jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_row public.feedback_people;
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if jsonb_typeof(p_person) is distinct from 'object'
     or exists(select 1 from jsonb_object_keys(p_person) k where k not in
       ('id','name','role','active','sort_order'))
     or char_length(btrim(coalesce(p_person->>'name',''))) not between 2 and 100
     or coalesce(p_person->>'role','') not in ('vendedor','motorista','ajudante')
     or jsonb_typeof(coalesce(p_person->'active','true'::jsonb)) <> 'boolean'
     or coalesce(p_person->>'sort_order','0') !~ '^[0-9]{1,3}$' then
    raise exception 'Perfil invalido' using errcode='22023';
  end if;
  if coalesce(p_person->>'id','') = '' then
    insert into public.feedback_people(name, role, active, sort_order, created_by)
    values (btrim(p_person->>'name'), p_person->>'role',
            coalesce((p_person->>'active')::boolean, true),
            coalesce((p_person->>'sort_order')::integer, 0), auth.uid())
    returning * into v_row;
  else
    update public.feedback_people
       set name=btrim(p_person->>'name'), role=p_person->>'role',
           active=coalesce((p_person->>'active')::boolean, true),
           sort_order=coalesce((p_person->>'sort_order')::integer, 0),
           updated_at=now()
     where id=(p_person->>'id')::uuid
    returning * into v_row;
    if not found then raise exception 'Perfil nao encontrado' using errcode='22023'; end if;
  end if;
  return to_jsonb(v_row);
end $$;
revoke all on function public.admin_save_feedback_person(jsonb) from public, anon, authenticated;
grant execute on function public.admin_save_feedback_person(jsonb) to authenticated;

-- Tratar avaliacao: qualquer pessoa ativa da equipe marca vista/resolvida
-- e pode assumir o retorno. Feedback e para melhorar o atendimento.
create function public.staff_update_feedback(p_id uuid, p_status text, p_assign_me boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_row public.customer_feedback;
begin
  if not public.is_staff() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_status not in ('nova','vista','resolvida') then
    raise exception 'Status invalido' using errcode='22023';
  end if;
  update public.customer_feedback
     set status=p_status,
         assigned_to=case when p_assign_me then auth.uid() else assigned_to end,
         resolved_by=case when p_status='resolvida' then auth.uid() else null end,
         resolved_at=case when p_status='resolvida' then now() else null end,
         updated_at=now()
   where id=p_id
  returning * into v_row;
  if not found then raise exception 'Avaliacao nao encontrada' using errcode='22023'; end if;
  return to_jsonb(v_row);
end $$;
revoke all on function public.staff_update_feedback(uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.staff_update_feedback(uuid,text,boolean) to authenticated;

insert into supabase_migrations.schema_migrations(version,name)
values ('20261228000100','feedback_clientes')
on conflict (version) do nothing;

commit;
