-- Três papéis: admin gerencia, user treina, pending_approval espera o admin.
-- O antigo revisor vira admin e o antigo estudante vira user.
alter table public.perfis drop constraint perfis_papel_check;
update public.perfis set papel = case papel when 'revisor' then 'admin' else 'user' end;
alter table public.perfis
  alter column papel set default 'pending_approval',
  add constraint perfis_papel_check check (papel in ('admin', 'user', 'pending_approval')),
  -- Vazio: nenhum admin decidiu ainda. Preenchido com pending_approval: acesso suspenso.
  add column papel_alterado_em timestamptz,
  add column papel_alterado_por uuid references public.perfis(id) on delete set null;
create index perfis_papel_alterado_por_idx on public.perfis (papel_alterado_por);

-- Só admin muda papel, e nunca o próprio. Assim sempre sobra um admin.
create function public.definir_papel(alvo uuid, autor uuid, novo text) returns void
language plpgsql set search_path = public as $$
begin
  -- Trava os admins para dois não se removerem ao mesmo tempo.
  perform 1 from perfis where papel = 'admin' order by id for update;
  if not exists (select 1 from perfis where id = autor and papel = 'admin') then
    raise exception 'só admin muda papel' using errcode = '42501';
  end if;
  if alvo = autor then
    raise exception 'ninguém muda o próprio papel' using errcode = '22023';
  end if;
  if novo is null or novo not in ('admin', 'user', 'pending_approval') then
    raise exception 'papel inválido' using errcode = '22023';
  end if;
  update perfis set papel = novo, papel_alterado_em = now(), papel_alterado_por = autor where id = alvo;
  if not found then raise exception 'pessoa não encontrada' using errcode = 'P0002'; end if;
end $$;
revoke execute on function public.definir_papel(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.definir_papel(uuid, uuid, text) to service_role;

-- Conta não aprovada ou suspensa não lê nada, nem falando direto com o banco.
create schema if not exists private;
grant usage on schema private to authenticated;
create function private.acesso_liberado() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfis
    where id = (select auth.uid()) and papel in ('admin', 'user'));
$$;
revoke execute on function private.acesso_liberado() from public, anon;
grant execute on function private.acesso_liberado() to authenticated;
alter policy "própria resposta" on public.submissoes
  using (usuario_id = (select auth.uid()) and (select private.acesso_liberado()));
alter policy "exames" on public.exames using ((select private.acesso_liberado()));

-- A revisão passa a ser do admin. O resto da função é igual ao da 004.
create or replace function public.resolver_revisao(revisao bigint, revisor uuid, nova_decisao text,
  texto text, pontos jsonb default null) returns void
language plpgsql set search_path = public as $$
declare
  r revisoes%rowtype;
  c correcoes%rowtype;
  total numeric(4,2);
  mudou boolean;
begin
  if not exists (select 1 from perfis where id = revisor and papel = 'admin') then
    raise exception 'só admin decide' using errcode = '42501';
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
