-- ═══════════════════════════════════════════════════════════════════
--  Nosso Caderno — esquema do banco, segurança (RLS) e Storage
--  Execute este arquivo inteiro no SQL Editor do Supabase.
--  Pode ser executado mais de uma vez sem apagar dados.
-- ═══════════════════════════════════════════════════════════════════

-- ───────────── Tabelas ─────────────

create table if not exists public.cadernos (
  id             uuid primary key default gen_random_uuid(),
  dono_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome           text not null default 'Nosso Caderno' check (char_length(nome) <= 200),
  configuracoes  jsonb not null default '{}'::jsonb,
  -- Sobe 1 a cada gravação. Serve para perceber que outro aparelho salvou antes.
  revisao        bigint not null default 0,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);

-- Fotografias, adesivos próprios e imagens de fundo. O arquivo em si fica no
-- Storage; aqui ficam apenas o caminho e a URL.
create table if not exists public.arquivos (
  id          uuid primary key default gen_random_uuid(),
  caderno_id  uuid not null references public.cadernos (id) on delete cascade,
  tipo        text not null check (tipo in ('fotografia', 'adesivo', 'fundo')),
  nome        text not null default '',
  bucket      text not null check (bucket in ('fotografias', 'adesivos', 'fundos')),
  caminho     text not null,
  url         text generated always as ('/storage/v1/object/authenticated/' || bucket || '/' || caminho) stored,
  mime        text,
  largura     integer,
  altura      integer,
  tamanho     bigint,
  origem      text,
  ordem       integer not null default 0,
  criado_em   timestamptz not null default now(),
  unique (bucket, caminho)
);

create table if not exists public.paginas (
  id                uuid primary key default gen_random_uuid(),
  caderno_id        uuid not null references public.cadernos (id) on delete cascade,
  posicao           integer not null check (posicao >= 0),
  fundo_tipo        text not null default 'papel' check (fundo_tipo in ('papel', 'imagem')),
  fundo_papel       text not null default 'creme',
  fundo_cor         text,
  fundo_arquivo_id  uuid references public.arquivos (id) on delete set null,
  configuracoes     jsonb not null default '{}'::jsonb,
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now(),
  -- Adiada até o fim da transação, para permitir reordenar páginas.
  constraint paginas_posicao_unica unique (caderno_id, posicao) deferrable initially deferred
);

create table if not exists public.elementos (
  id             uuid primary key default gen_random_uuid(),
  pagina_id      uuid not null references public.paginas (id) on delete cascade,
  tipo           text not null check (tipo in ('texto', 'fotografia', 'adesivo', 'decoracao')),
  conteudo       text not null default '',
  arquivo_id     uuid references public.arquivos (id) on delete set null,
  imagem_url     text,
  x              double precision not null default 0,
  y              double precision not null default 0,
  largura        double precision not null check (largura > 0),
  altura         double precision not null check (altura > 0),
  rotacao        double precision not null default 0,
  camada         integer not null default 0,
  estilos        jsonb not null default '{}'::jsonb,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);

-- ───────────── Índices ─────────────

create index if not exists cadernos_dono_idx     on public.cadernos  (dono_id);
create index if not exists arquivos_caderno_idx  on public.arquivos  (caderno_id);
create index if not exists paginas_fundo_idx     on public.paginas   (fundo_arquivo_id);
create index if not exists elementos_pagina_idx  on public.elementos (pagina_id, camada);
create index if not exists elementos_arquivo_idx on public.elementos (arquivo_id);

-- ───────────── Segurança: cada pessoa só enxerga e altera o que é dela ─────────────

alter table public.cadernos  enable row level security;
alter table public.arquivos  enable row level security;
alter table public.paginas   enable row level security;
alter table public.elementos enable row level security;

revoke all on public.cadernos, public.arquivos, public.paginas, public.elementos from anon;
grant select, insert, update, delete
  on public.cadernos, public.arquivos, public.paginas, public.elementos to authenticated;

drop policy if exists "dono do caderno" on public.cadernos;
create policy "dono do caderno" on public.cadernos
  for all to authenticated
  using (dono_id = (select auth.uid()))
  with check (dono_id = (select auth.uid()));

drop policy if exists "dono dos arquivos" on public.arquivos;
create policy "dono dos arquivos" on public.arquivos
  for all to authenticated
  using (exists (select 1 from public.cadernos c
                 where c.id = caderno_id and c.dono_id = (select auth.uid())))
  with check (exists (select 1 from public.cadernos c
                      where c.id = caderno_id and c.dono_id = (select auth.uid())));

drop policy if exists "dono das paginas" on public.paginas;
create policy "dono das paginas" on public.paginas
  for all to authenticated
  using (exists (select 1 from public.cadernos c
                 where c.id = caderno_id and c.dono_id = (select auth.uid())))
  with check (exists (select 1 from public.cadernos c
                      where c.id = caderno_id and c.dono_id = (select auth.uid())));

drop policy if exists "dono dos elementos" on public.elementos;
create policy "dono dos elementos" on public.elementos
  for all to authenticated
  using (exists (select 1 from public.paginas p join public.cadernos c on c.id = p.caderno_id
                 where p.id = pagina_id and c.dono_id = (select auth.uid())))
  with check (exists (select 1 from public.paginas p join public.cadernos c on c.id = p.caderno_id
                      where p.id = pagina_id and c.dono_id = (select auth.uid())));

-- ───────────── Leitura: devolve o caderno inteiro de uma vez ─────────────

create or replace function public.carregar_caderno(p_id uuid)
returns jsonb
language sql stable security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'caderno', to_jsonb(c),
    'arquivos', coalesce((select jsonb_agg(to_jsonb(a) order by a.ordem, a.criado_em, a.id)
                          from public.arquivos a where a.caderno_id = c.id), '[]'::jsonb),
    'paginas', coalesce((select jsonb_agg(to_jsonb(p) order by p.posicao)
                         from public.paginas p where p.caderno_id = c.id), '[]'::jsonb),
    'elementos', coalesce((select jsonb_agg(to_jsonb(e) order by e.camada, e.id)
                           from public.elementos e join public.paginas p on p.id = e.pagina_id
                           where p.caderno_id = c.id), '[]'::jsonb)
  )
  from public.cadernos c
  where c.id = p_id;
$$;

-- ───────────── Gravação: tudo ou nada ─────────────
-- Recebe só o que mudou. Roda numa única transação, então uma queda de internet
-- no meio nunca deixa o caderno pela metade. Como os IDs nascem no navegador,
-- repetir o mesmo envio não duplica nada. As regras RLS continuam valendo.

create or replace function public.salvar_caderno(p_mudancas jsonb, p_revisao_base bigint)
returns bigint
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_id      uuid := (p_mudancas #>> '{caderno,id}')::uuid;
  v_revisao bigint;
begin
  if auth.uid() is null then
    raise exception 'É preciso entrar para salvar o caderno.' using errcode = '42501';
  end if;

  select revisao into v_revisao from public.cadernos where id = v_id for update;

  if not found then
    insert into public.cadernos (id, nome, configuracoes)
    values (v_id,
            coalesce(p_mudancas #>> '{caderno,nome}', 'Nosso Caderno'),
            coalesce(p_mudancas #> '{caderno,configuracoes}', '{}'::jsonb));
    v_revisao := 0;
  elsif v_revisao is distinct from p_revisao_base then
    raise exception 'conflito_de_revisao' using errcode = 'PT409';
  end if;

  insert into public.arquivos (id, caderno_id, tipo, nome, bucket, caminho, mime, largura, altura, tamanho, origem, ordem)
  select r.id, v_id, r.tipo, coalesce(r.nome, ''), r.bucket, r.caminho, r.mime, r.largura, r.altura, r.tamanho, r.origem, coalesce(r.ordem, 0)
  from jsonb_to_recordset(coalesce(p_mudancas -> 'arquivos', '[]'::jsonb))
    as r(id uuid, tipo text, nome text, bucket text, caminho text, mime text,
         largura integer, altura integer, tamanho bigint, origem text, ordem integer)
  on conflict (id) do update set
    tipo = excluded.tipo, nome = excluded.nome, bucket = excluded.bucket, caminho = excluded.caminho,
    mime = excluded.mime, largura = excluded.largura, altura = excluded.altura,
    tamanho = excluded.tamanho, origem = excluded.origem, ordem = excluded.ordem;

  insert into public.paginas (id, caderno_id, posicao, fundo_tipo, fundo_papel, fundo_cor, fundo_arquivo_id, configuracoes)
  select r.id, v_id, r.posicao, r.fundo_tipo, r.fundo_papel, r.fundo_cor, r.fundo_arquivo_id, coalesce(r.configuracoes, '{}'::jsonb)
  from jsonb_to_recordset(coalesce(p_mudancas -> 'paginas', '[]'::jsonb))
    as r(id uuid, posicao integer, fundo_tipo text, fundo_papel text, fundo_cor text, fundo_arquivo_id uuid, configuracoes jsonb)
  on conflict (id) do update set
    posicao = excluded.posicao, fundo_tipo = excluded.fundo_tipo, fundo_papel = excluded.fundo_papel,
    fundo_cor = excluded.fundo_cor, fundo_arquivo_id = excluded.fundo_arquivo_id,
    configuracoes = excluded.configuracoes, atualizado_em = now();

  insert into public.elementos (id, pagina_id, tipo, conteudo, arquivo_id, imagem_url, x, y, largura, altura, rotacao, camada, estilos)
  select r.id, r.pagina_id, r.tipo, coalesce(r.conteudo, ''), r.arquivo_id,
         (select a.url from public.arquivos a where a.id = r.arquivo_id),
         r.x, r.y, r.largura, r.altura, r.rotacao, r.camada, coalesce(r.estilos, '{}'::jsonb)
  from jsonb_to_recordset(coalesce(p_mudancas -> 'elementos', '[]'::jsonb))
    as r(id uuid, pagina_id uuid, tipo text, conteudo text, arquivo_id uuid,
         x double precision, y double precision, largura double precision, altura double precision,
         rotacao double precision, camada integer, estilos jsonb)
  on conflict (id) do update set
    pagina_id = excluded.pagina_id, tipo = excluded.tipo, conteudo = excluded.conteudo,
    arquivo_id = excluded.arquivo_id, imagem_url = excluded.imagem_url,
    x = excluded.x, y = excluded.y, largura = excluded.largura, altura = excluded.altura,
    rotacao = excluded.rotacao, camada = excluded.camada, estilos = excluded.estilos, atualizado_em = now();

  -- Exclusões por último: um elemento que mudou de página já foi movido acima.
  delete from public.elementos e using public.paginas p
  where p.id = e.pagina_id and p.caderno_id = v_id
    and e.id in (select value::uuid from jsonb_array_elements_text(coalesce(p_mudancas -> 'excluir_elementos', '[]'::jsonb)));

  delete from public.paginas
  where caderno_id = v_id
    and id in (select value::uuid from jsonb_array_elements_text(coalesce(p_mudancas -> 'excluir_paginas', '[]'::jsonb)));

  delete from public.arquivos
  where caderno_id = v_id
    and id in (select value::uuid from jsonb_array_elements_text(coalesce(p_mudancas -> 'excluir_arquivos', '[]'::jsonb)));

  update public.cadernos set
    nome = coalesce(p_mudancas #>> '{caderno,nome}', nome),
    configuracoes = coalesce(p_mudancas #> '{caderno,configuracoes}', configuracoes),
    revisao = v_revisao + 1,
    atualizado_em = now()
  where id = v_id;

  return v_revisao + 1;
end;
$$;

revoke all on function public.carregar_caderno(uuid) from public, anon;
revoke all on function public.salvar_caderno(jsonb, bigint) from public, anon;
grant execute on function public.carregar_caderno(uuid) to authenticated;
grant execute on function public.salvar_caderno(jsonb, bigint) to authenticated;

-- ───────────── Storage: três buckets privados ─────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('fotografias', 'fotografias', false, 52428800, array['image/jpeg','image/png','image/webp','image/gif','image/avif']),
  ('adesivos',    'adesivos',    false, 10485760, array['image/jpeg','image/png','image/webp','image/gif','image/avif']),
  ('fundos',      'fundos',      false, 52428800, array['image/jpeg','image/png','image/webp','image/gif','image/avif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Os arquivos ficam em <id do usuário>/<id do caderno>/<arquivo>.
drop policy if exists "caderno: ver os proprios arquivos" on storage.objects;
create policy "caderno: ver os proprios arquivos" on storage.objects
  for select to authenticated
  using (bucket_id in ('fotografias', 'adesivos', 'fundos')
         and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "caderno: enviar arquivos" on storage.objects;
create policy "caderno: enviar arquivos" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('fotografias', 'adesivos', 'fundos')
              and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "caderno: trocar os proprios arquivos" on storage.objects;
create policy "caderno: trocar os proprios arquivos" on storage.objects
  for update to authenticated
  using (bucket_id in ('fotografias', 'adesivos', 'fundos')
         and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('fotografias', 'adesivos', 'fundos')
              and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "caderno: excluir os proprios arquivos" on storage.objects;
create policy "caderno: excluir os proprios arquivos" on storage.objects
  for delete to authenticated
  using (bucket_id in ('fotografias', 'adesivos', 'fundos')
         and (storage.foldername(name))[1] = (select auth.uid())::text);
