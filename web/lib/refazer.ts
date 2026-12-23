// Regras de quando refazer uma questão. Sem banco nem rede, para poder testar.

export type Tentativa = {
  id: string;
  questaoId: number;
  status: string;
  criadoEm: string;
  nota: number | null;
  notaMaxima: number;
};

const LIMITE = 3;
const formato = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });

/** O dia vira à meia-noite de Brasília, em qualquer servidor. */
export const diaBrasilia = (momento: Date) => formato.format(momento);

/** Envios que falharam ou eram curtos demais não contam como tentativa. */
const conta = (t: Tentativa) => t.status !== "falhou" && t.status !== "insuficiente";
const maisNovaPrimeiro = (a: Tentativa, b: Tentativa) => Date.parse(b.criadoEm) - Date.parse(a.criadoEm);

export type Situacao = "disponivel" | "amanha" | "refeita" | "nao";

/** Situação de uma tentativa, dadas todas as da mesma questão. */
export function situacaoRefazer(atual: Tentativa, todas: Tentativa[], agora: Date): Situacao {
  const nova = todas.some((t) => conta(t) && t.id !== atual.id && Date.parse(t.criadoEm) > Date.parse(atual.criadoEm));
  if (nova) return "refeita";
  if (atual.status !== "corrigida" || atual.nota === null || atual.nota >= atual.notaMaxima) return "nao";
  return diaBrasilia(new Date(atual.criadoEm)) < diaBrasilia(agora) ? "disponivel" : "amanha";
}

/** Até 3 questões de dias anteriores, da menor para a maior nota relativa. */
export function escolherParaRefazer<T extends Tentativa>(tentativas: T[], agora: Date): T[] {
  return tentativas
    .filter((t) => situacaoRefazer(t, tentativas.filter((o) => o.questaoId === t.questaoId), agora) === "disponivel")
    .sort((a, b) => a.nota! / a.notaMaxima - b.nota! / b.notaMaxima || Date.parse(a.criadoEm) - Date.parse(b.criadoEm))
    .slice(0, LIMITE);
}

/** Última tentativa corrigida antes desta. */
export const tentativaAnterior = <T extends Tentativa>(atual: Tentativa, todas: T[]): T | null =>
  todas.filter((t) => t.status === "corrigida" && t.nota !== null && Date.parse(t.criadoEm) < Date.parse(atual.criadoEm))
    .sort(maisNovaPrimeiro)[0] ?? null;

export const maisRecente = (todas: Tentativa[]) => todas.filter(conta).sort(maisNovaPrimeiro)[0] ?? null;
