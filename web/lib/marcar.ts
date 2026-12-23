export type Parte = { texto: string; numeros: number[] };

/** Divide a resposta nos trechos citados, para sublinhar cada um com seu número. */
export function marcar(resposta: string, evidencias: { numero: number; trecho: string | null }[]): Parte[] {
  const faixas = evidencias.flatMap(({ numero, trecho }) => {
    const palavras = trecho?.trim().split(/\s+/).filter(Boolean) ?? [];
    if (!palavras.length) return [];
    // Aceita outra quebra de linha, caixa ou tipo de aspas, como a conferência aceita.
    const padrao = palavras.map((p) =>
      p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/["“”«»]/g, '["“”«»]').replace(/['‘’]/g, "['‘’]"),
    ).join("\\s+");
    const m = new RegExp(padrao, "iu").exec(resposta);
    return m ? [{ numero, inicio: m.index, fim: m.index + m[0].length }] : [];
  });
  const cortes = [...new Set([0, resposta.length, ...faixas.flatMap((f) => [f.inicio, f.fim])])].sort((a, b) => a - b);
  return cortes.slice(1).map((fim, i) => ({
    texto: resposta.slice(cortes[i], fim),
    numeros: faixas.filter((f) => f.inicio <= cortes[i] && f.fim >= fim).map((f) => f.numero),
  }));
}
