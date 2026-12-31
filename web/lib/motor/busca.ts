import "server-only";
import { banco } from "../supabase";
import { lerCitacoes, numeroArtigo, temInciso } from "./citacoes";
import { gerarEmbeddings, type Consumo } from "./ia";

// Ponto de partida do TRD. Ajuste depois de medir com 10 consultas.
export const SIMILARIDADE_MINIMA = 0.35;
const POR_CONSULTA = 5;
const MAXIMO = 15;
const MAXIMO_SEMELHANTES = 6;

export type Trecho = {
  id: number;
  content: string;
  metadata: { norma: string; dispositivo: string; parte?: number; fonte_url: string };
  similarity: number | null;
};

/** Artigos que o próprio espelho cita, achados pelo número e não por semelhança. */
async function buscarCitados(criterios: string[]): Promise<Trecho[]> {
  const citacoes = criterios.flatMap(lerCitacoes);
  if (!citacoes.length) return [];
  const { data, error } = await banco().from("documents").select("id, content, metadata")
    .eq("metadata->>tipo", "legislacao")
    .in("metadata->>norma", [...new Set(citacoes.map((c) => c.norma))])
    .in("metadata->>dispositivo", [...new Set(citacoes.flatMap((c) => [`art. ${c.artigo}`, `art. ${c.artigo}º`]))]);
  if (error) throw new Error(`Falha na busca de fundamentos: ${error.message}`);
  const achados = citacoes.flatMap((c) => {
    const partes = data
      .filter((d) => d.metadata.norma === c.norma && numeroArtigo(d.metadata.dispositivo) === c.artigo)
      .sort((a, b) => a.metadata.parte - b.metadata.parte);
    const parte = partes.find((d) => c.inciso && temInciso(d.content, c.inciso)) ?? partes[0];
    return parte ? [{ ...parte, similarity: null } as Trecho] : [];
  });
  return [...new Map(achados.map((t) => [t.id, t])).values()];
}

/** Semelhantes a cada critério, em legislação e súmulas, sem repetir trecho. */
async function buscarSemelhantes(criterios: string[], consumo: Consumo): Promise<Trecho[]> {
  const vetores = await gerarEmbeddings(criterios, consumo);
  const respostas = await Promise.all(
    vetores.flatMap((v) => ["legislacao", "sumula"].map(async (tipo) => {
      const { data, error } = await banco().rpc("match_documents", {
        query_embedding: v, match_count: POR_CONSULTA, filter: { tipo },
      });
      if (error) throw new Error(`Falha na busca de fundamentos: ${error.message}`);
      return data as (Trecho & { similarity: number })[];
    })),
  );
  const melhores = new Map<number, Trecho & { similarity: number }>();
  for (const t of respostas.flat()) {
    if (t.similarity >= SIMILARIDADE_MINIMA && t.similarity > (melhores.get(t.id)?.similarity ?? 0))
      melhores.set(t.id, t);
  }
  return [...melhores.values()].sort((a, b) => b.similarity - a.similarity);
}

/** Primeiro o que o espelho cita, depois o que mais se parece com os critérios. */
export async function buscarFundamentos(criterios: string[], consumo: Consumo): Promise<Trecho[]> {
  const [citados, semelhantes] = await Promise.all([
    buscarCitados(criterios), buscarSemelhantes(criterios, consumo),
  ]);
  const ids = new Set(citados.map((t) => t.id));
  const extras = semelhantes.filter((t) => !ids.has(t.id)).slice(0, MAXIMO_SEMELHANTES);
  const notas = new Map(semelhantes.map((t) => [t.id, t.similarity]));
  return [...citados.map((t) => ({ ...t, similarity: notas.get(t.id) ?? null })), ...extras].slice(0, MAXIMO);
}
