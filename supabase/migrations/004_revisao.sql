-- Contestação de quem respondeu e decisão de quem revisa.
alter table public.revisoes add column contestacao text;

-- Uma contestação por correção, sempre da própria pessoa.
create function public.contestar_correcao(envio uuid, pessoa uuid, motivo text) returns void
language plpgsql set search_path = public as $$
declare
  c correcoes%rowtype;
begin
  select co.* into c from correcoes co join submissoes s on s.id = co.submissao_id
  where s.id = envio and s.usuario_id = pessoa for update of co;
  if not found then raise exception 'correção não encontrada' using errcode = 'P0002'; end if;
  if char_length(trim(motivo)) not between 10 and 2000 then
    raise exception 'motivo inválido' using errcode = '22023';
  end if;
  if c.situacao = 'aguardando_revisao'
     or exists (select 1 from revisoes where correcao_id = c.id and origem = 'contestacao') then
    raise exception 'correção já contestada ou em revisão' using errcode = '55000';
  end if;
  insert into revisoes (correcao_id, origem, motivos, contestacao)
  values (c.id, 'contestacao', array['contestacao'], trim(motivo));
  update correcoes set situacao = 'aguardando_revisao' where id = c.id;
  update submissoes set status = 'aguardando_revisao', atualizado_em = now() where id = envio;
end $$;

-- pontos: {"id do critério": valor}, com todos os critérios, só quando a nota muda.
create function public.resolver_revisao(revisao bigint, revisor uuid, nova_decisao text,
  texto text, pontos jsonb default null) returns void
language plpgsql set search_path = public as $$
declare
  r revisoes%rowtype;
  c correcoes%rowtype;
  total numeric(4,2);
  mudou boolean;
begin
  if not exists (select 1 from perfis where id = revisor and papel = 'revisor') then
    raise exception 'só revisor decide' using errcode = '42501';
  end if;
  if nova_decisao is null or nova_decisao not in ('mantida', 'alterada') then
    raise exception 'decisão inválida' using errcode = '22023';
  end if;
  select * into r from revisoes where id = revisao for update;
  if not found or r.status <> 'pendente' then
    raise exception 'revisão já resolvida' using errcode = '55000';
  end if;
  if coalesce(trim(texto), '') = '' and (nova_decisao = 'alterada' or r.origem = 'contestacao') then
    raise exception 'comentário obrigatório' using errcode = '22023';
  end if;
  select * into c from correcoes where id = r.correcao_id for update;

  if nova_decisao = 'alterada' then
    if pontos is null or jsonb_typeof(pontos) <> 'object'
       or (select count(*) from jsonb_object_keys(pontos))
          <> (select count(*) from correcao_criterios where correcao_id = c.id)
       or exists (
         select 1 from correcao_criterios cc join criterios cr on cr.id = cc.criterio_id
         where cc.correcao_id = c.id and not coalesce(
           (pontos->>(cc.criterio_id::text))::numeric = any (cr.valores_permitidos), false)) then
      raise exception 'pontos inválidos' using errcode = '22023';
    end if;
    select sum((pontos->>(criterio_id::text))::numeric),
           bool_or((pontos->>(criterio_id::text))::numeric <> pontos_final)
      into total, mudou from correcao_criterios where correcao_id = c.id;
    if not mudou and total = c.nota_final then
      raise exception 'nenhum ponto mudou' using errcode = '22023';
    end if;
    update correcao_criterios cc set
      pontos_final = (pontos->>(cc.criterio_id::text))::numeric,
      tipo_erro = case when (pontos->>(cc.criterio_id::text))::numeric >= cr.valor_maximo then null
        else coalesce(cc.tipo_erro, 'resposta_incompleta') end
    from criterios cr where cr.id = cc.criterio_id and cc.correcao_id = c.id;
  else
    total := c.nota_final;
  end if;

  update correcoes set nota_final = total, situacao = 'revisada' where id = c.id;
  update submissoes set status = 'corrigida', atualizado_em = now() where id = c.submissao_id;
  update revisoes set status = 'resolvida', decisao = nova_decisao, revisor_id = revisor,
    comentario = nullif(trim(texto), ''), resolvido_em = now() where id = r.id;
end $$;

revoke execute on function public.contestar_correcao(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.resolver_revisao(bigint, uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.contestar_correcao(uuid, uuid, text) to service_role;
grant execute on function public.resolver_revisao(bigint, uuid, text, text, jsonb) to service_role;
