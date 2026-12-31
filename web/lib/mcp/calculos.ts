// Contas e autenticação do servidor MCP. Sem banco nem rede, para poder testar.
import { createHash, timingSafeEqual } from "node:crypto";

const MINIMO_TOKEN = 32;
const resumo = (t: string) => createHash("sha256").update(t).digest();

/** Compara em tempo constante. Sem token configurado, ou com um curto demais, ninguém entra. */
export function autorizado(cabecalho: string | null, token: string | undefined): boolean {
  if (!token || token.length < MINIMO_TOKEN) return false;
  const recebido = /^Bearer +(\S+)$/i.exec(cabecalho ?? "")?.[1];
  return !!recebido && timingSafeEqual(resumo(recebido), resumo(token));
}

export type Execucao = {
  workflow: string; status: "em_andamento" | "sucesso" | "falha";
  etapa_erro: string | null; mensagem_erro: string | null;
  tokens_entrada: number | null; tokens_saida: number | null;
  iniciado_em: string; finalizado_em: string | null;
};

const arredondar = (v: number, casas: number) => Number(v.toFixed(casas));

/** Igual ao percentile_cont do Postgres, para bater com vw_indicadores_diarios. */
export function percentil(valores: number[], p: number): number | null {
  if (!valores.length) return null;
  const v = [...valores].sort((a, b) => a - b);
  const pos = (v.length - 1) * p;
  const base = Math.floor(pos);
  return v[base] + ((v[base + 1] ?? v[base]) - v[base]) * (pos - base);
}

export const segundos = (e: Execucao) =>
  e.finalizado_em ? arredondar((Date.parse(e.finalizado_em) - Date.parse(e.iniciado_em)) / 1000, 1) : null;
export const tokens = (e: Execucao) => (e.tokens_entrada ?? 0) + (e.tokens_saida ?? 0);

/** Indicadores por processo. A taxa de sucesso só conta o que já terminou. */
export function resumirExecucoes(lista: Execucao[]) {
  return [...Map.groupBy(lista, (e) => e.workflow)].map(([processo, l]) => {
    const sucessos = l.filter((e) => e.status === "sucesso");
    const falhas = l.filter((e) => e.status === "falha");
    const tempos = sucessos.flatMap((e) => segundos(e) ?? []);
    const finalizadas = sucessos.length + falhas.length;
    const tempo = (p: number) => { const t = percentil(tempos, p); return t === null ? null : arredondar(t, 1); };
    return {
      processo, execucoes: l.length, sucessos: sucessos.length, falhas: falhas.length,
      em_andamento: l.length - finalizadas,
      taxa_sucesso: finalizadas ? arredondar(sucessos.length / finalizadas, 3) : null,
      mediana_segundos: tempo(0.5), p95_segundos: tempo(0.95),
      tokens: l.reduce((t, e) => t + tokens(e), 0),
      falhas_por_etapa: Object.fromEntries(
        [...Map.groupBy(falhas, (e) => e.etapa_erro ?? "desconhecida")].map(([etapa, f]) => [etapa, f.length])),
    };
  });
}

export type Erro = { tipo_erro: string; ocorrencias: number; respostas_afetadas: number; pontos_perdidos: number };

/** Junta as linhas de várias pessoas, do erro que mais tira pontos para o que menos tira. */
export function somarErros(linhas: Erro[]): Erro[] {
  const soma = (l: Erro[], campo: Exclude<keyof Erro, "tipo_erro">) => l.reduce((t, e) => t + Number(e[campo]), 0);
  return [...Map.groupBy(linhas, (e) => e.tipo_erro)].map(([tipo_erro, l]) => ({
    tipo_erro, ocorrencias: soma(l, "ocorrencias"), respostas_afetadas: soma(l, "respostas_afetadas"),
    pontos_perdidos: arredondar(soma(l, "pontos_perdidos"), 2),
  })).sort((a, b) => b.pontos_perdidos - a.pontos_perdidos);
}
