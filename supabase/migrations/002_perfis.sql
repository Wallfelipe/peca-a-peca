-- Login com e-mail e senha pelo Supabase Auth, com um papel por pessoa.
-- Uma conta sem linha em perfis não acessa nada: o papel é dado à mão.
create table public.perfis (
  id        uuid primary key references auth.users(id) on delete cascade,
  nome      text not null,
  papel     text not null check (papel in ('estudante', 'revisor')),
  criado_em timestamptz not null default now()
);

alter table public.perfis enable row level security;
revoke all on public.perfis from anon, authenticated;
grant all on public.perfis to service_role;

-- Toda resposta de treino tem dona. Só os casos de avaliação ficam sem.
alter table public.submissoes
  add column usuario_id uuid references public.perfis(id),
  add constraint submissoes_usuario_obrigatorio
    check (origem = 'avaliacao' or usuario_id is not null);
create index submissoes_usuario_idx on public.submissoes (usuario_id, criado_em desc);

-- Quem decidiu cada revisão
alter table public.revisoes
  add column revisor_id uuid references public.perfis(id);

-- Histórico separado por pessoa. Quem consulta precisa filtrar usuario_id.
create or replace view public.vw_erros_recorrentes with (security_invoker = true) as
select cc.tipo_erro,
       count(*) as ocorrencias,
       count(distinct co.submissao_id) as respostas_afetadas,
       sum(cr.valor_maximo - cc.pontos_final) as pontos_perdidos,
       s.usuario_id
from public.correcao_criterios cc
join public.correcoes co  on co.id = cc.correcao_id
join public.submissoes s  on s.id = co.submissao_id
join public.criterios cr  on cr.id = cc.criterio_id
where s.origem = 'estudante'
  and co.situacao in ('liberada', 'revisada')
  and cc.tipo_erro is not null
  and cc.pontos_final < cr.valor_maximo
group by s.usuario_id, cc.tipo_erro;
