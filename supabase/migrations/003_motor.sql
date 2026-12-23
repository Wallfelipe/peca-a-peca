-- O motor de correção passou do n8n para o código do site.
alter table public.execucoes rename column execucao_n8n to execucao_id;

-- Etapa em andamento, para a tela Corrigindo
alter table public.submissoes
  add column etapa text not null default 'recebida'
    check (etapa in ('recebida', 'legislacao', 'correcao', 'conferencia'));

-- Indexação repetível: o mesmo trecho nunca entra duas vezes.
create unique index documents_hash_unico on public.documents ((metadata->>'hash'));

-- Grava a correção inteira ou nada.
create function public.gravar_correcao(dados jsonb) returns bigint
language plpgsql set search_path = public as $$
declare
  nova bigint;
  envio uuid := (dados->>'submissao_id')::uuid;
  motivos text[] := array(select jsonb_array_elements_text(dados->'motivos'));
  em_revisao boolean := cardinality(motivos) > 0;
begin
  perform 1 from submissoes where id = envio and status = 'processando' for update;
  if not found then
    raise exception 'submissão % não está em processamento', envio;
  end if;

  insert into correcoes (submissao_id, nota_ia, nota_final, nota_maxima, divergencia,
    resumo, recomendacao, proxima_questao_id, situacao, modelo, versao_prompt)
  values (envio, (dados->>'nota')::numeric, (dados->>'nota')::numeric,
    (dados->>'nota_maxima')::numeric, (dados->>'divergencia')::numeric,
    dados->>'resumo', dados->>'recomendacao', (dados->>'proxima_questao_id')::bigint,
    case when em_revisao then 'aguardando_revisao' else 'liberada' end,
    dados->>'modelo', dados->>'versao_prompt')
  returning id into nova;

  insert into correcao_criterios (correcao_id, criterio_id, pontos_ia, pontos_final,
    evidencia, justificativa, tipo_erro)
  select nova, c.criterio_id, c.pontos, c.pontos, c.evidencia, c.justificativa, c.tipo_erro
  from jsonb_to_recordset(dados->'criterios') as c(criterio_id bigint, pontos numeric,
    evidencia text, justificativa text, tipo_erro text);

  insert into correcao_fontes (correcao_id, document_id, similaridade)
  select nova, f.id, f.similaridade
  from jsonb_to_recordset(dados->'fontes') as f(id bigint, similaridade float);

  if em_revisao then
    insert into revisoes (correcao_id, origem, motivos) values (nova, 'sistema', motivos);
  end if;

  update submissoes set status = case when em_revisao then 'aguardando_revisao'
    else 'corrigida' end, atualizado_em = now() where id = envio;
  return nova;
end $$;

revoke execute on function public.gravar_correcao(jsonb) from public, anon, authenticated;
grant execute on function public.gravar_correcao(jsonb) to service_role;
