import "server-only";
import { gerarEmbeddings } from "../motor/ia";
import { SIMILARIDADE_MINIMA } from "../motor/busca";
import { STATUS_VISIVEIS } from "../questoes";
import { banco } from "../supabase";
import { processo, resumirExecucoes, segundos, somarErros, tokens, type Erro, type Execucao } from "./calculos";

// Tudo aqui só lê. Alterar nota depende de uma pessoa, na tela Revisão.

const MAXIMO_EXECUCOES = 1000; // limite de linhas por consulta do Supabase

function ok<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(`Banco: ${error.message}`);
  return data as NonNullable<T>;
}

type Vizinho = { content: string; metadata: Record<string, unknown>; similarity: number };

export async function buscarFundamento(consulta: string, tipo: "legislacao" | "sumula") {
  const [vetor] = await gerarEmbeddings([consulta], { entrada: 0, saida: 0 });
  const achados = ok(await banco().rpc("match_documents", {
    query_embedding: vetor, match_count: 5, filter: { tipo },
  })) as Vizinho[];
  return {
    trechos: achados.filter((t) => t.similarity >= SIMILARIDADE_MINIMA).map((t) => ({
      norma: t.metadata.norma, dispositivo: t.metadata.dispositivo, texto: t.content,
      fonte: t.metadata.fonte_url, similaridade: Number(t.similarity.toFixed(3)),
    })),
  };
}

type Chave = { questao_id: number } | { exame: number; ordem: number };

/** Sempre pela chave exata da questão, nunca por semelhança. */
export async function buscarEspelho(chave: Chave) {
  const base = banco().from("questoes")
    .select("id, tipo, ordem, valor_maximo, peca_esperada, texto_espelho, temas, status_validacao, " +
      "exames!inner(numero), criterios(ordem, item, descricao, valores_permitidos, valor_maximo, fundamentos)");
  const filtrada = "questao_id" in chave ? base.eq("id", chave.questao_id)
    : base.eq("exames.numero", chave.exame).eq("ordem", chave.ordem);
  const { data, error } = await filtrada.maybeSingle();
  if (error) throw new Error(`Banco: ${error.message}`);
  if (!data) return null;
  const { id, exames, criterios, ...q } = data as unknown as {
    id: number; exames: { numero: number }; criterios: { ordem: number }[];
  };
  return { questao_id: id, exame: exames.numero, ...q, criterios: criterios.sort((a, b) => a.ordem - b.ordem) };
}

export async function buscarQuestoesSimilares(questaoId: number, limite: number) {
  const db = banco();
  // O vetor do enunciado já está no banco: comparar questões não gasta IA.
  const { data: origem, error } = await db.from("documents").select("embedding")
    .eq("metadata->>tipo", "questao").eq("metadata->>questao_id", String(questaoId)).maybeSingle();
  if (error) throw new Error(`Banco: ${error.message}`);
  if (!origem?.embedding) return null;
  const [vizinhas, questoes] = await Promise.all([
    db.rpc("match_documents", { query_embedding: origem.embedding, match_count: 200, filter: { tipo: "questao" } }),
    db.from("questoes").select("id, tipo, ordem, temas, status_validacao, exames!inner(numero)")
      .in("status_validacao", STATUS_VISIVEIS).neq("id", questaoId),
  ]);
  const porId = new Map((ok(questoes) as unknown as {
    id: number; tipo: string; ordem: number; temas: string[]; status_validacao: string; exames: { numero: number };
  }[]).map((q) => [q.id, q]));
  return (ok(vizinhas) as Vizinho[]).flatMap((v) => {
    const q = porId.get(Number(v.metadata.questao_id));
    return q ? [{
      questao_id: q.id, exame: q.exames.numero, tipo: q.tipo, ordem: q.ordem, temas: q.temas,
      status_validacao: q.status_validacao, similaridade: Number(v.similarity.toFixed(3)),
    }] : [];
  }).slice(0, limite);
}

export async function consultarHistorico(usuarioId: string | undefined, limite: number) {
  const base = banco().from("vw_erros_recorrentes")
    .select("tipo_erro, ocorrencias, respostas_afetadas, pontos_perdidos");
  const linhas = ok(await (usuarioId ? base.eq("usuario_id", usuarioId) : base)) as Erro[];
  return { escopo: usuarioId ? "uma pessoa" : "todas as pessoas", erros: somarErros(linhas).slice(0, limite) };
}

export async function consultarExecucoes(dias: number, status: Execucao["status"] | undefined, limite: number) {
  const desde = new Date(Date.now() - dias * 86_400_000).toISOString();
  const linhas = ok(await banco().from("execucoes")
    .select("workflow, status, etapa_erro, mensagem_erro, tokens_entrada, tokens_saida, iniciado_em, finalizado_em, submissoes(origem)")
    .gte("iniciado_em", desde).order("iniciado_em", { ascending: false }).limit(MAXIMO_EXECUCOES)) as unknown as (Execucao & { submissoes: { origem: string } | null })[];
  const lista: Execucao[] = linhas.map(({ submissoes, ...e }) => ({ ...e, origem: submissoes?.origem }));
  return {
    periodo_dias: dias, desde,
    // No limite, o resumo cobre só as mais recentes.
    resumo_incompleto: lista.length === MAXIMO_EXECUCOES,
    resumo: resumirExecucoes(lista),
    execucoes: lista.filter((e) => !status || e.status === status).slice(0, limite).map((e) => ({
      processo: processo(e), status: e.status, iniciado_em: e.iniciado_em, segundos: segundos(e),
      tokens: tokens(e), etapa_erro: e.etapa_erro, mensagem_erro: e.mensagem_erro,
    })),
  };
}
