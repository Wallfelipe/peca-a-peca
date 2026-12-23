export type Citacao = { norma: string; artigo: string; inciso: string | null };

const NORMAS = [
  "Lei 9.868/1999", "Lei 9.882/1999", "Lei 12.016/2009", "Lei 13.300/2016", "Lei 9.507/1997",
  "Lei 4.717/1965", "Lei 7.347/1985", "Lei 11.417/2006",
];
const digitos = (t: string) => t.replace(/\D/g, "");

/**
 * Artigos citados em um critério do espelho. Em "Art. 5º ou Art. 37, ambos da
 * CRFB/88", a norma vem depois: cada artigo fica com a próxima que aparecer.
 */
export function lerCitacoes(texto: string): Citacao[] {
  const saida: Citacao[] = [];
  let abertas: Omit<Citacao, "norma">[] = [];
  const padrao =
    /\bart\.?\s*(\d+)\s*[º°o]?(-[A-Z]\b)?(?:[^;()]*?\binciso\s+([IVXLC]+)\b)?|(CRFB|CF\/88)|(CPC)|\blei\s+(?:federal\s+)?(?:n[º°o.]*\s*)?([\d.]+)\/\d+/gi;
  // O inciso só pode ser do próprio artigo, então cada trecho começa em um "Art.".
  for (const parte of texto.split(/(?=\bart\.?\s*\d)/i)) {
    for (const m of parte.matchAll(padrao)) {
      if (m[1]) {
        abertas.push({ artigo: m[1] + (m[2]?.toUpperCase() ?? ""), inciso: m[3]?.toUpperCase() ?? null });
        continue;
      }
      const norma = m[4] ? "CF/88" : m[5] ? "CPC"
        : NORMAS.find((n) => digitos(n.split("/")[0]) === digitos(m[6]));
      if (norma) saida.push(...abertas.map((a) => ({ norma, ...a })));
      abertas = [];
    }
  }
  return saida;
}

/** "art. 5º" e "art. 103-A" viram "5" e "103-A". */
export const numeroArtigo = (dispositivo: string) =>
  dispositivo.replace(/^art\.\s*(\d+)º?(-[A-Z])?.*$/, "$1$2");

/** O trecho traz este inciso no começo de uma linha? */
export const temInciso = (conteudo: string, inciso: string) =>
  new RegExp(`^${inciso}\\s*[–-]`, "m").test(conteudo);
