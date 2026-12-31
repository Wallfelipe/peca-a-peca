// Contas do painel de monitoramento. Sem banco nem rede, para poder testar.
import { duracao, percentil, tokens, type Execucao } from "./mcp/calculos.ts";
import { diaBrasilia } from "./refazer.ts";

export type Origem = "estudante" | "avaliacao";
export type ExecucaoPainel = Execucao & { id: number; origem: Origem | null; tipo: "peca" | "questao" | null };
export type CorrecaoPainel = { fontes: number; revisoes: { origem: string; decisao: string | null }[] };
export type Parte = { parte: number; total: number };
export type Dia = { dia: string; sucessos: number; falhas: number };

/** Fração para mostrar com o total ao lado. Sem total, não há percentual. */
export const taxa = ({ parte, total }: Parte) => (total ? parte / total : null);
const tempos = (l: ExecucaoPainel[]) => {
  const t = l.filter((e) => e.status === "sucesso").flatMap((e) => duracao(e) ?? []);
  return { total: t.length, mediana: percentil(t, 0.5), p95: percentil(t, 0.95) };
};

export function calcular(execucoes: ExecucaoPainel[], correcoes: CorrecaoPainel[], dias: number, agora: Date) {
  const corrigir = execucoes.filter((e) => e.workflow === "corrigir");
  const finalizadas = corrigir.filter((e) => e.status !== "em_andamento");
  const falhas = finalizadas.filter((e) => e.status === "falha");
  const comTokens = finalizadas.filter((e) => tokens(e) > 0 && e.status === "sucesso");
  const decididas = correcoes.flatMap((c) => c.revisoes).filter((r) => r.decisao);

  const porDia = Map.groupBy(finalizadas, (e) => diaBrasilia(new Date(e.iniciado_em)));
  const serie: Dia[] = Array.from({ length: dias }, (_, i) => {
    const dia = diaBrasilia(new Date(agora.getTime() - (dias - 1 - i) * 86_400_000));
    const l = porDia.get(dia) ?? [];
    return { dia, sucessos: l.filter((e) => e.status === "sucesso").length, falhas: l.filter((e) => e.status === "falha").length };
  });
  return {
    sucesso: { parte: finalizadas.length - falhas.length, total: finalizadas.length },
    tempo: tempos(corrigir),
    tempoPeca: tempos(corrigir.filter((e) => e.tipo === "peca")),
    tempoQuestao: tempos(corrigir.filter((e) => e.tipo === "questao")),
    revisao: { parte: correcoes.filter((c) => c.revisoes.length).length, total: correcoes.length },
    concordancia: { parte: decididas.filter((r) => r.decisao === "mantida").length, total: decididas.length },
    rag: { parte: correcoes.filter((c) => c.fontes > 0).length, total: correcoes.length },
    tokensPorCorrecao: comTokens.length ? Math.round(comTokens.reduce((t, e) => t + tokens(e), 0) / comTokens.length) : null,
    etapas: [...Map.groupBy(falhas, (e) => e.etapa_erro ?? "desconhecida")]
      .map(([etapa, l]) => ({ etapa, falhas: l.length })).sort((a, b) => b.falhas - a.falhas),
    serie,
  };
}

export type Resultado = { rodada: string; passou: boolean; versao_prompt: string; modelo: string; criado_em: string };
export type Rodada = Parte & { rodada: string; versao: string; modelo: string; quando: string };

/** Uma linha por rodada de avaliação, da mais nova para a mais antiga. */
export function agruparRodadas(resultados: Resultado[]): Rodada[] {
  return [...Map.groupBy(resultados, (r) => r.rodada)].map(([rodada, l]) => ({
    rodada, versao: l[0].versao_prompt, modelo: l[0].modelo,
    quando: l.map((r) => r.criado_em).sort().at(-1)!,
    parte: l.filter((r) => r.passou).length, total: l.length,
  })).sort((a, b) => Date.parse(b.quando) - Date.parse(a.quando));
}
