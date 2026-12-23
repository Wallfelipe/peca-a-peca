// Contas da tela Progresso. Sem banco nem rede, para poder testar.
import type { Tentativa } from "./refazer";

export type TentativaProva = Tentativa & { titulo: string; exame: number; ordem: number };
export type Ponto = { id: string; titulo: string; percentual: number };
export type Exame = { numero: number; itens: { ordem: number; nota: number; maxima: number }[]; total: number; maximo: number };
export type Resumo = { respostas: number; aproveitamento: number; evolucao: Ponto[]; exame: Exame | null };

const ULTIMAS = 8;
const centavos = (v: number) => Math.round(v * 100);
const soma = (valores: number[]) => valores.reduce((t, v) => t + centavos(v), 0) / 100;

/** Só entram notas definitivas: a que aguarda revisão ainda pode mudar. */
export function resumir(tentativas: TentativaProva[]): Resumo {
  const certas = tentativas
    .filter((t) => t.status === "corrigida" && t.nota !== null)
    .sort((a, b) => Date.parse(a.criadoEm) - Date.parse(b.criadoEm));
  // A última tentativa de cada questão, para refazer contar a favor.
  const atuais = [...new Map(certas.map((t) => [t.questaoId, t])).values()];
  const maximo = soma(atuais.map((t) => t.notaMaxima));

  const completos = [...Map.groupBy(atuais, (t) => t.exame)].filter(([, l]) => l.length === 5);
  const fim = (l: TentativaProva[]) => Math.max(...l.map((t) => Date.parse(t.criadoEm)));
  const ultimo = completos.sort(([, a], [, b]) => fim(b) - fim(a))[0];
  return {
    respostas: certas.length,
    aproveitamento: maximo ? soma(atuais.map((t) => t.nota!)) / maximo : 0,
    evolucao: certas.slice(-ULTIMAS).map((t) => ({ id: t.id, titulo: t.titulo, percentual: t.nota! / t.notaMaxima })),
    exame: ultimo ? {
      numero: ultimo[0],
      itens: ultimo[1].sort((a, b) => a.ordem - b.ordem).map((t) => ({ ordem: t.ordem, nota: t.nota!, maxima: t.notaMaxima })),
      total: soma(ultimo[1].map((t) => t.nota!)), maximo: soma(ultimo[1].map((t) => t.notaMaxima)),
    } : null,
  };
}
