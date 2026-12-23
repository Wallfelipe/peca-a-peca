import "server-only";
import { banco } from "./supabase";

export type ItemFila = { id: number; titulo: string; motivos: string[]; criadoEm: string };

export type Revisao = ItemFila & {
  notaAtual: number;
  notaMaxima: number;
  divergencia: number;
  contestacao: string | null;
  resumo: string;
  autor: string | null;
  resposta: string;
  enunciado: string;
  espelho: string;
  criterios: {
    id: number; descricao: string; valores: number[]; maximo: number;
    pontosIa: number; pontos: number; evidencia: string | null; justificativa: string;
  }[];
};

const QUESTAO = "questoes!inner(tipo, ordem, exames!inner(numero)";
const nomear = (q: { tipo: string; ordem: number; exames: { numero: number } }) =>
  `${q.tipo === "peca" ? "Peça" : `Questão ${q.ordem}`}, ${q.exames.numero}º Exame`;

/** Pendentes, da mais antiga para a mais nova. Só chame depois de exigirRevisor. */
export async function listarFila(): Promise<ItemFila[]> {
  const { data, error } = await banco()
    .from("revisoes")
    .select(`id, motivos, criado_em, correcoes!inner(submissoes!inner(origem, ${QUESTAO})))`)
    .eq("status", "pendente")
    .eq("correcoes.submissoes.origem", "estudante")
    .order("criado_em");
  if (error) throw new Error(`Falha ao ler a fila: ${error.message}`);
  return (data as any[]).map((r) => ({
    id: r.id, motivos: r.motivos, criadoEm: r.criado_em, titulo: nomear(r.correcoes.submissoes.questoes),
  }));
}

export async function buscarRevisao(id: number): Promise<Revisao | null> {
  const { data, error } = await banco()
    .from("revisoes")
    .select("id, motivos, criado_em, contestacao, correcoes!inner(nota_final, nota_maxima, divergencia, resumo, " +
      `submissoes!inner(usuario_id, texto, ${QUESTAO}, enunciado, texto_espelho)), ` +
      "correcao_criterios(pontos_ia, pontos_final, evidencia, justificativa, " +
      "criterios!inner(id, ordem, descricao, valores_permitidos, valor_maximo)))")
    .eq("id", id)
    .eq("status", "pendente")
    .maybeSingle();
  if (error) throw new Error(`Falha ao ler a revisão: ${error.message}`);
  if (!data) return null;
  const r = data as any;
  const c = r.correcoes;
  const s = c.submissoes;
  return {
    id: r.id, motivos: r.motivos, criadoEm: r.criado_em, titulo: nomear(s.questoes),
    notaAtual: Number(c.nota_final), notaMaxima: Number(c.nota_maxima), divergencia: Number(c.divergencia),
    contestacao: r.contestacao, resumo: c.resumo, autor: s.usuario_id, resposta: s.texto,
    enunciado: s.questoes.enunciado, espelho: s.questoes.texto_espelho,
    criterios: c.correcao_criterios
      .sort((a: any, b: any) => a.criterios.ordem - b.criterios.ordem)
      .map((l: any) => ({
        id: l.criterios.id, descricao: l.criterios.descricao,
        valores: l.criterios.valores_permitidos.map(Number).sort((a: number, b: number) => a - b),
        maximo: Number(l.criterios.valor_maximo), pontosIa: Number(l.pontos_ia), pontos: Number(l.pontos_final),
        evidencia: l.evidencia, justificativa: l.justificativa,
      })),
  };
}
