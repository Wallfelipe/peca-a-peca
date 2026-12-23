import "server-only";
import { STATUS_VISIVEIS } from "./questoes";
import type { TentativaProva } from "./progresso";
import { banco, clienteSessao } from "./supabase";

// Dados de uma pessoa são lidos com o login dela: mesmo que uma consulta daqui
// esqueça o filtro, o banco só devolve o que é dela (006_acesso_por_usuario.sql).

export type ItemHistorico = {
  id: string;
  titulo: string;
  status: string;
  nota: number | null;
  valor: number;
};

type Linha = {
  id: string;
  status: string;
  questoes: { tipo: string; ordem: number; valor_maximo: number; exames: { numero: number } };
  correcoes: { nota_final: number } | null;
};

/** Últimas respostas da própria pessoa. O filtro por usuario_id é obrigatório. */
export async function ultimasCorrecoes(usuario: string): Promise<ItemHistorico[]> {
  const { data, error } = await (await clienteSessao())
    .from("submissoes")
    .select("id, status, questoes!inner(tipo, ordem, valor_maximo, exames!inner(numero)), correcoes(nota_final)")
    .eq("usuario_id", usuario)
    .eq("origem", "estudante")
    .order("criado_em", { ascending: false })
    .limit(5);
  if (error) throw new Error(`Falha ao ler o histórico: ${error.message}`);
  return (data as unknown as Linha[]).map((l) => ({
    id: l.id,
    titulo: `${l.questoes.tipo === "peca" ? "Peça" : `Questão ${l.questoes.ordem}`}, ${l.questoes.exames.numero}º Exame`,
    status: l.status,
    nota: l.correcoes ? Number(l.correcoes.nota_final) : null,
    valor: Number(l.questoes.valor_maximo),
  }));
}

/** Questões que a pessoa já respondeu. Envios que falharam não contam. */
export async function questoesRespondidas(usuario: string): Promise<Set<number>> {
  const { data, error } = await (await clienteSessao())
    .from("submissoes")
    .select("questao_id")
    .eq("usuario_id", usuario)
    .eq("origem", "estudante")
    .neq("status", "falhou");
  if (error) throw new Error(`Falha ao ler as respostas: ${error.message}`);
  return new Set(data.map((l) => l.questao_id as number));
}

export type Envio = {
  id: string;
  questaoId: number;
  titulo: string;
  peca: boolean;
  status: string;
  etapa: string;
  texto: string;
};

export type Resultado = {
  nota: number;
  notaMaxima: number;
  notaIa: number;
  provisoria: boolean;
  revisao: { decisao: string; comentario: string | null } | null;
  contestada: boolean;
  resumo: string;
  recomendacao: string | null;
  proxima: number | null;
  enunciado: string;
  espelho: string;
  pecaEsperada: string | null;
  criterios: {
    id: number; item: string | null; descricao: string; maximo: number; pontos: number;
    evidencia: string | null; justificativa: string; tipoErro: string | null;
  }[];
  fontes: { id: number; norma: string; dispositivo: string; texto: string; url: string }[];
};

/** Um envio da própria pessoa. O de outra pessoa devolve null, como se não existisse. */
export async function buscarEnvio(id: string, usuario: string): Promise<Envio | null> {
  const { data, error } = await (await clienteSessao())
    .from("submissoes")
    .select("id, questao_id, status, etapa, texto, questoes!inner(tipo, ordem, exames!inner(numero))")
    .eq("id", id)
    .eq("usuario_id", usuario)
    .maybeSingle();
  if (error) throw new Error(`Falha ao ler o envio: ${error.message}`);
  if (!data) return null;
  const q = data.questoes as unknown as Linha["questoes"];
  return {
    id: data.id, questaoId: data.questao_id, status: data.status, etapa: data.etapa, texto: data.texto,
    peca: q.tipo === "peca",
    titulo: `${q.tipo === "peca" ? "Peça" : `Questão ${q.ordem}`}, ${q.exames.numero}º Exame`,
  };
}

/** Correção com espelho. Só chame com um envio que veio de buscarEnvio. */
export async function buscarResultado(envio: Envio): Promise<Resultado> {
  const sessao = await clienteSessao();
  // O login da pessoa não lê o espelho: ele vem do servidor, pelo ID da questão.
  const [{ data, error }, gabarito] = await Promise.all([sessao
    .from("correcoes")
    .select("nota_ia, nota_final, nota_maxima, situacao, revisoes(id, origem, decisao, comentario), resumo, recomendacao, proxima_questao_id, " +
      "correcao_criterios(pontos_final, evidencia, justificativa, tipo_erro, " +
      "criterios!inner(id, ordem, item, descricao, valor_maximo)), " +
      "correcao_fontes(similaridade, documents!inner(id, content, metadata))")
    .eq("submissao_id", envio.id)
    .single(),
    banco().from("questoes").select("enunciado, texto_espelho, peca_esperada").eq("id", envio.questaoId).single(),
  ]);
  if (gabarito.error) throw new Error(`Falha ao ler o espelho: ${gabarito.error.message}`);
  if (error) throw new Error(`Falha ao ler a correção: ${error.message}`);
  const c = data as any;
  const revisoes = c.revisoes.sort((a: any, b: any) => b.id - a.id);
  return {
    notaIa: Number(c.nota_ia),
    revisao: revisoes.find((r: any) => r.decisao) ?? null,
    contestada: revisoes.some((r: any) => r.origem === "contestacao"),
    nota: Number(c.nota_final),
    notaMaxima: Number(c.nota_maxima),
    provisoria: c.situacao === "aguardando_revisao",
    resumo: c.resumo,
    recomendacao: c.recomendacao,
    proxima: c.proxima_questao_id,
    enunciado: gabarito.data.enunciado,
    espelho: gabarito.data.texto_espelho,
    pecaEsperada: gabarito.data.peca_esperada,
    criterios: c.correcao_criterios
      .sort((a: any, b: any) => a.criterios.ordem - b.criterios.ordem)
      .map((l: any) => ({
        id: l.criterios.id, item: l.criterios.item, descricao: l.criterios.descricao,
        maximo: Number(l.criterios.valor_maximo), pontos: Number(l.pontos_final),
        evidencia: l.evidencia, justificativa: l.justificativa, tipoErro: l.tipo_erro,
      })),
    fontes: c.correcao_fontes
      // Sem similaridade é o artigo citado no espelho: vem primeiro.
      .sort((a: any, b: any) => (b.similaridade ?? 1) - (a.similaridade ?? 1))
      .map((f: any) => ({
        id: f.documents.id, texto: f.documents.content, norma: f.documents.metadata.norma,
        dispositivo: f.documents.metadata.dispositivo, url: f.documents.metadata.fonte_url,
      })),
  };
}

export type TentativaNomeada = TentativaProva;

/** Tentativas da própria pessoa, de uma questão ou de todas. */
export async function listarTentativas(usuario: string, questao?: number): Promise<TentativaNomeada[]> {
  let consulta = (await clienteSessao())
    .from("submissoes")
    .select("id, questao_id, status, criado_em, " +
      "questoes!inner(tipo, ordem, valor_maximo, exames!inner(numero)), correcoes(nota_final)")
    .eq("usuario_id", usuario)
    .eq("origem", "estudante")
    .in("questoes.status_validacao", STATUS_VISIVEIS)
    .order("criado_em", { ascending: false });
  if (questao) consulta = consulta.eq("questao_id", questao);
  const { data, error } = await consulta;
  if (error) throw new Error(`Falha ao ler as tentativas: ${error.message}`);
  return (data as unknown as (Linha & { questao_id: number; criado_em: string })[]).map((l) => ({
    id: l.id, questaoId: l.questao_id, status: l.status, criadoEm: l.criado_em,
    nota: l.correcoes ? Number(l.correcoes.nota_final) : null, notaMaxima: Number(l.questoes.valor_maximo),
    exame: l.questoes.exames.numero, ordem: l.questoes.ordem,
    titulo: `${l.questoes.tipo === "peca" ? "Peça" : `Questão ${l.questoes.ordem}`}, ${l.questoes.exames.numero}º Exame`,
  }));
}

export type ErroRecorrente = { tipo: string; pontos: number; respostas: number };

/** O que mais tira pontos da própria pessoa, do maior para o menor. */
export async function errosRecorrentes(usuario: string): Promise<ErroRecorrente[]> {
  const { data, error } = await (await clienteSessao())
    .from("vw_erros_recorrentes")
    .select("tipo_erro, pontos_perdidos, respostas_afetadas")
    .eq("usuario_id", usuario)
    .order("pontos_perdidos", { ascending: false });
  if (error) throw new Error(`Falha ao ler os erros recorrentes: ${error.message}`);
  return data.map((l) => ({ tipo: l.tipo_erro, pontos: Number(l.pontos_perdidos), respostas: Number(l.respostas_afetadas) }));
}

/** Pontos por critério de uma tentativa que veio de listarTentativas. */
export async function pontosPorCriterio(tentativa: string): Promise<Map<number, number>> {
  const { data, error } = await (await clienteSessao())
    .from("correcao_criterios")
    .select("criterio_id, pontos_final, correcoes!inner(submissao_id)")
    .eq("correcoes.submissao_id", tentativa);
  if (error) throw new Error(`Falha ao comparar tentativas: ${error.message}`);
  return new Map(data.map((l) => [l.criterio_id, Number(l.pontos_final)]));
}

/** Texto da última resposta já corrigida, para a folha começar em branco. */
export async function ultimaRespostaCorrigida(usuario: string, questao: number): Promise<string | null> {
  const { data, error } = await (await clienteSessao())
    .from("submissoes")
    .select("texto")
    .eq("usuario_id", usuario)
    .eq("questao_id", questao)
    .in("status", ["corrigida", "aguardando_revisao"])
    .order("criado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Falha ao ler a última resposta: ${error.message}`);
  return data?.texto ?? null;
}
