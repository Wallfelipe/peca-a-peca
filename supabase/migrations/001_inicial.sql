create schema if not exists extensions;
create extension if not exists vector with schema extensions;
set search_path = public, extensions;

-- CONTEÚDO DAS PROVAS -------------------------------------------------
create table exames (
  id            bigint generated always as identity primary key,
  numero        int  not null,
  area          text not null default 'constitucional',
  data_prova    date,
  arquivo_prova text,
  arquivo_espelho text,
  unique (numero, area)
);

create table questoes (
  id             bigint generated always as identity primary key,
  exame_id       bigint not null references exames(id),
  tipo           text not null check (tipo in ('peca', 'questao')),
  ordem          int  not null check (ordem between 0 and 4), -- 0 = peça
  enunciado      text not null,
  peca_esperada  text,
  texto_espelho  text not null,
  valor_maximo   numeric(4,2) not null check (valor_maximo > 0),
  limite_linhas  int,
  temas          text[] not null default '{}',
  status_validacao text not null default 'pendente'
    check (status_validacao in ('pendente', 'validada', 'desatualizada')),
  nota_atualizacao text,
  unique (exame_id, ordem),
  check ((tipo = 'peca') = (ordem = 0))
);

create table criterios (
  id           bigint generated always as identity primary key,
  questao_id   bigint not null references questoes(id) on delete cascade,
  ordem        int  not null,
  item         text,                    -- 'A', 'B' ou seção da peça
  descricao    text not null,
  valores_permitidos numeric(4,2)[] not null,
  valor_maximo numeric(4,2) not null,
  fundamentos  text[] not null default '{}',
  unique (questao_id, ordem),
  check (0 = any(valores_permitidos)),
  check (valor_maximo = any(valores_permitidos))
);

-- BASE VETORIAL (formato esperado pelo nó Supabase Vector Store) -------
create table documents (
  id        bigint generated always as identity primary key,
  content   text not null,
  metadata  jsonb not null default '{}',
  embedding vector(1536)
);
create index documents_metadata_idx on documents using gin (metadata);

create function match_documents (
  query_embedding vector(1536),
  match_count int default null,
  filter jsonb default '{}'
) returns table (id bigint, content text, metadata jsonb, similarity float)
language sql stable
set search_path = public, extensions
as $$
  select d.id, d.content, d.metadata,
         (1 - (d.embedding <=> query_embedding))::float
  from documents d
  where d.metadata @> filter
  order by d.embedding <=> query_embedding
  limit match_count;
$$;

-- RESPOSTAS E CORREÇÕES -----------------------------------------------
create table submissoes (
  id               uuid primary key default gen_random_uuid(),
  chave_idempotencia uuid not null unique,
  questao_id       bigint not null references questoes(id),
  texto            text not null,
  origem           text not null default 'estudante'
    check (origem in ('estudante', 'avaliacao')),
  tempo_segundos   int check (tempo_segundos >= 0),
  status           text not null default 'recebida' check (status in
    ('recebida', 'processando', 'corrigida', 'aguardando_revisao',
     'insuficiente', 'falhou')),
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now()
);

create table correcoes (
  id             bigint generated always as identity primary key,
  submissao_id   uuid not null unique references submissoes(id),
  nota_ia        numeric(4,2) not null,
  nota_final     numeric(4,2) not null,
  nota_maxima    numeric(4,2) not null,
  divergencia    numeric(4,2) not null default 0,
  resumo         text not null,
  recomendacao   text,
  proxima_questao_id bigint references questoes(id),
  situacao       text not null check (situacao in
    ('liberada', 'aguardando_revisao', 'revisada')),
  modelo         text not null,
  versao_prompt  text not null,
  criado_em      timestamptz not null default now(),
  check (nota_final between 0 and nota_maxima)
);

create table correcao_criterios (
  id            bigint generated always as identity primary key,
  correcao_id   bigint not null references correcoes(id) on delete cascade,
  criterio_id   bigint not null references criterios(id),
  pontos_ia     numeric(4,2) not null,
  pontos_final  numeric(4,2) not null,
  evidencia     text,
  justificativa text not null,
  tipo_erro     text check (tipo_erro in
    ('peca_inadequada', 'enderecamento', 'legitimidade', 'cabimento',
     'tese_ausente', 'tese_incorreta', 'fundamento_ausente',
     'fundamento_incorreto', 'pedido_incompleto', 'fechamento',
     'resposta_incompleta')),
  unique (correcao_id, criterio_id)
);

create table correcao_fontes (
  correcao_id bigint not null references correcoes(id) on delete cascade,
  document_id bigint not null references documents(id),
  similaridade float,
  primary key (correcao_id, document_id)
);

create table revisoes (
  id           bigint generated always as identity primary key,
  correcao_id  bigint not null references correcoes(id),
  origem       text not null check (origem in ('sistema', 'contestacao')),
  motivos      text[] not null,
  status       text not null default 'pendente'
    check (status in ('pendente', 'resolvida')),
  decisao      text check (decisao in ('mantida', 'alterada')),
  comentario   text,
  criado_em    timestamptz not null default now(),
  resolvido_em timestamptz
);
create unique index revisao_pendente_unica
  on revisoes (correcao_id) where status = 'pendente';

-- MONITORAMENTO -------------------------------------------------------
create table execucoes (
  id              bigint generated always as identity primary key,
  workflow        text not null,
  execucao_n8n    text not null,
  submissao_id    uuid references submissoes(id),
  status          text not null default 'em_andamento'
    check (status in ('em_andamento', 'sucesso', 'falha')),
  etapa_erro      text,
  mensagem_erro   text,
  tokens_entrada  int,
  tokens_saida    int,
  iniciado_em     timestamptz not null default now(),
  finalizado_em   timestamptz,
  unique (workflow, execucao_n8n)
);

create table casos_avaliacao (
  id          bigint generated always as identity primary key,
  codigo      text not null unique,
  questao_id  bigint not null references questoes(id),
  descricao   text not null,
  texto       text not null,
  nota_minima numeric(4,2) not null,
  nota_maxima numeric(4,2) not null,
  check (nota_minima <= nota_maxima)
);

create table resultados_avaliacao (
  id           bigint generated always as identity primary key,
  rodada       uuid not null,
  caso_id      bigint not null references casos_avaliacao(id),
  submissao_id uuid references submissoes(id),
  nota         numeric(4,2),
  passou       boolean not null,
  versao_prompt text not null,
  modelo       text not null,
  criado_em    timestamptz not null default now(),
  unique (rodada, caso_id)
);

-- VIEWS ---------------------------------------------------------------
-- Provas cuja soma de critérios não bate com o valor da questão
create view vw_provas_inconsistentes with (security_invoker = true) as
select q.id, e.numero as exame, q.ordem, q.valor_maximo,
       coalesce(sum(c.valor_maximo), 0) as soma_criterios
from questoes q
join exames e on e.id = q.exame_id
left join criterios c on c.questao_id = q.id
group by q.id, e.numero
having coalesce(sum(c.valor_maximo), 0) <> q.valor_maximo;

-- Só correções confiáveis alimentam o histórico
create view vw_erros_recorrentes with (security_invoker = true) as
select cc.tipo_erro,
       count(*) as ocorrencias,
       count(distinct co.submissao_id) as respostas_afetadas,
       sum(cr.valor_maximo - cc.pontos_final) as pontos_perdidos
from correcao_criterios cc
join correcoes co  on co.id = cc.correcao_id
join submissoes s  on s.id = co.submissao_id
join criterios cr  on cr.id = cc.criterio_id
where s.origem = 'estudante'
  and co.situacao in ('liberada', 'revisada')
  and cc.tipo_erro is not null
  and cc.pontos_final < cr.valor_maximo
group by cc.tipo_erro;

create view vw_indicadores_diarios with (security_invoker = true) as
select (iniciado_em at time zone 'America/Sao_Paulo')::date as dia,
       workflow,
       count(*) as execucoes,
       count(*) filter (where status = 'sucesso') as sucessos,
       count(*) filter (where status = 'falha') as falhas,
       percentile_cont(0.5) within group (
         order by extract(epoch from finalizado_em - iniciado_em)
       ) filter (where status = 'sucesso') as mediana_segundos,
       percentile_cont(0.95) within group (
         order by extract(epoch from finalizado_em - iniciado_em)
       ) filter (where status = 'sucesso') as p95_segundos,
       sum(coalesce(tokens_entrada, 0) + coalesce(tokens_saida, 0)) as tokens
from execucoes
group by 1, 2;

-- SEGURANÇA -----------------------------------------------------------
-- RLS ligada e sem políticas: só o servidor acessa os dados.
do $$
declare t text;
begin
  foreach t in array array['exames','questoes','criterios','documents',
    'submissoes','correcoes','correcao_criterios','correcao_fontes',
    'revisoes','execucoes','casos_avaliacao','resultados_avaliacao']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function match_documents to service_role;
