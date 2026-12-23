-- Erros recorrentes: só a tentativa confiável mais recente de cada questão.
create or replace view public.vw_erros_recorrentes with (security_invoker = true) as
with ultimas as (
  select distinct on (s.usuario_id, s.questao_id) s.usuario_id, s.id as submissao_id, co.id as correcao_id
  from public.submissoes s
  join public.correcoes co on co.submissao_id = s.id
  where s.origem = 'estudante' and co.situacao in ('liberada', 'revisada')
  order by s.usuario_id, s.questao_id, s.criado_em desc, s.id
)
select cc.tipo_erro,
       count(*) as ocorrencias,
       count(distinct u.submissao_id) as respostas_afetadas,
       sum(cr.valor_maximo - cc.pontos_final) as pontos_perdidos,
       u.usuario_id
from ultimas u
join public.correcao_criterios cc on cc.correcao_id = u.correcao_id
join public.criterios cr on cr.id = cc.criterio_id
where cc.tipo_erro is not null and cc.pontos_final < cr.valor_maximo
group by u.usuario_id, cc.tipo_erro;
