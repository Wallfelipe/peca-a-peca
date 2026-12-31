import "server-only";
import { agruparRodadas, calcular, type CorrecaoPainel, type ExecucaoPainel, type Origem, type Resultado } from "./indicadores";
import { diaBrasilia } from "./refazer";
import { banco } from "./supabase";

// Só chame depois de exigirAdmin().

const MAXIMO = 1000; // limite de linhas por consulta do Supabase

function ok<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(`Falha ao ler o monitoramento: ${error.message}`);
  return data as NonNullable<T>;
}

/** Correções de quem estuda e da avaliação nunca se misturam: `origem` escolhe quais entram. */
export async function lerPainel(dias: number, origem: Origem) {
  const agora = new Date();
  // Começa à meia-noite de Brasília do primeiro dia do gráfico.
  const primeiro = diaBrasilia(new Date(agora.getTime() - (dias - 1) * 86_400_000));
  const desde = new Date(`${primeiro}T00:00:00-03:00`).toISOString();
  const [execucoes, correcoes, resultados] = await Promise.all([
    banco().from("execucoes").select("id, workflow, status, etapa_erro, mensagem_erro, tokens_entrada, tokens_saida, " +
      "iniciado_em, finalizado_em, submissoes(origem, questoes(tipo))")
      .gte("iniciado_em", desde).order("iniciado_em", { ascending: false }).limit(MAXIMO),
    banco().from("correcoes").select("id, correcao_fontes(count), revisoes(origem, decisao), submissoes!inner(origem)")
      .eq("submissoes.origem", origem).gte("criado_em", desde).order("criado_em", { ascending: false }).limit(MAXIMO),
    banco().from("resultados_avaliacao").select("rodada, passou, versao_prompt, modelo, criado_em")
      .order("criado_em", { ascending: false }).limit(MAXIMO),
  ]);
  const todas: ExecucaoPainel[] = (ok(execucoes) as any[]).map(({ submissoes: s, ...e }) => ({
    ...e, origem: s?.origem ?? null, tipo: s?.questoes?.tipo ?? null,
  }));
  const lista: CorrecaoPainel[] = (ok(correcoes) as any[]).map((c) => ({
    fontes: c.correcao_fontes[0]?.count ?? 0, revisoes: c.revisoes,
  }));
  return {
    ...calcular(todas.filter((e) => e.origem === origem), lista, dias, agora),
    // A indexação não tem origem, então aparece nas duas visões.
    falhasRecentes: todas.filter((e) => e.status === "falha" && (e.origem === origem || !e.origem)).slice(0, 10),
    rodadas: agruparRodadas(ok(resultados) as Resultado[]).slice(0, 10),
    incompleto: todas.length === MAXIMO || lista.length === MAXIMO,
  };
}
