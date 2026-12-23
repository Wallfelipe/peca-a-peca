-- Segunda proteção: com o login da pessoa, o banco só entrega o que é dela.
-- Gravar continua restrito ao servidor. Revisor também lê só pelo servidor.

-- Começa do zero: nada liberado, nem em tabelas futuras.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on function public.match_documents from public, anon, authenticated;
grant execute on function public.match_documents to service_role;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- Só leitura e só estas colunas. O espelho (texto_espelho, peca_esperada) e os
-- temas ficam de fora: quem os entrega é o servidor, depois da correção.
grant select (id, usuario_id, questao_id, texto, origem, status, etapa, criado_em)
  on public.submissoes to authenticated;
grant select (id, submissao_id, nota_ia, nota_final, nota_maxima, situacao, resumo, recomendacao, proxima_questao_id)
  on public.correcoes to authenticated;
grant select (correcao_id, criterio_id, pontos_final, evidencia, justificativa, tipo_erro)
  on public.correcao_criterios to authenticated;
grant select (correcao_id, document_id, similaridade) on public.correcao_fontes to authenticated;
grant select (id, correcao_id, origem, decisao, comentario) on public.revisoes to authenticated;
grant select (id, ordem, item, descricao, valor_maximo) on public.criterios to authenticated;
grant select (id, content, metadata) on public.documents to authenticated;
grant select (id, exame_id, tipo, ordem, valor_maximo, limite_linhas, status_validacao)
  on public.questoes to authenticated;
grant select (id, numero) on public.exames to authenticated;
grant select on public.vw_erros_recorrentes to authenticated;

-- Só submissoes confere a pessoa. As outras regras se apoiam nela, porque a
-- subconsulta também passa pelas regras da tabela consultada.
create policy "própria resposta" on public.submissoes for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy "correção da própria resposta" on public.correcoes for select to authenticated
  using (exists (select 1 from public.submissoes s where s.id = submissao_id));
create policy "critérios da própria correção" on public.correcao_criterios for select to authenticated
  using (exists (select 1 from public.correcoes c where c.id = correcao_id));
create policy "fontes da própria correção" on public.correcao_fontes for select to authenticated
  using (exists (select 1 from public.correcoes c where c.id = correcao_id));
create policy "revisões da própria correção" on public.revisoes for select to authenticated
  using (exists (select 1 from public.correcoes c where c.id = correcao_id));
create policy "critério já corrigido" on public.criterios for select to authenticated
  using (exists (select 1 from public.correcao_criterios cc where cc.criterio_id = criterios.id));
create policy "fonte já citada" on public.documents for select to authenticated
  using (exists (select 1 from public.correcao_fontes f where f.document_id = documents.id));
create policy "questão já respondida" on public.questoes for select to authenticated
  using (exists (select 1 from public.submissoes s where s.questao_id = questoes.id));
create policy "exames" on public.exames for select to authenticated using (true);

create index correcao_criterios_criterio_idx on public.correcao_criterios (criterio_id);
create index correcao_fontes_document_idx on public.correcao_fontes (document_id);
