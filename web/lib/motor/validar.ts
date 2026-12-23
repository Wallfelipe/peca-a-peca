// Regras que não dependem da IA: valores permitidos, evidência e soma.
// Sem acesso a banco nem rede, para poder ser testado sozinho.

export const TIPOS_ERRO = [
  "peca_inadequada", "enderecamento", "legitimidade", "cabimento",
  "tese_ausente", "tese_incorreta", "fundamento_ausente",
  "fundamento_incorreto", "pedido_incompleto", "fechamento",
  "resposta_incompleta",
] as const;
export type TipoErro = (typeof TIPOS_ERRO)[number];

export type Criterio = {
  id: number;
  item: string | null;
  descricao: string;
  valores: number[];
  maximo: number;
};

export type Avaliacao = {
  evidencia: string | null;
  justificativa: string;
  pontos: number;
  tipo_erro: TipoErro | null;
};

export type Saida = {
  peca_adequada: boolean | null;
  criterios: Record<string, Avaliacao>;
  resumo: string;
  recomendacao: string;
};

export class ErroFormato extends Error {}

export const chaveCriterio = (id: number) => `criterio_${id}`;
const centavos = (n: number) => Math.round(n * 100);

/**
 * Um campo obrigatório por critério, cada um só com os próprios valores.
 * Assim a IA não consegue repetir, pular nem inventar pontuação.
 */
export function esquema(criterios: Criterio[], peca: boolean) {
  const objeto = (properties: Record<string, unknown>) => ({
    type: "object", properties, required: Object.keys(properties), additionalProperties: false,
  });
  return objeto({
    peca_adequada: { type: peca ? "boolean" : "null" },
    criterios: objeto(Object.fromEntries(criterios.map((c) => [chaveCriterio(c.id), objeto({
      evidencia: { type: ["string", "null"] },
      justificativa: { type: "string" },
      pontos: { type: "number", enum: c.valores },
      tipo_erro: { type: ["string", "null"], enum: [...TIPOS_ERRO, null] },
    })]))),
    resumo: { type: "string" },
    recomendacao: { type: "string" },
  });
}

/** Confere a saída de novo em código. Lança ErroFormato se algo fugir da regra. */
export function conferirFormato(saida: Saida, criterios: Criterio[], peca: boolean): Saida {
  const recebidos = Object.keys(saida?.criterios ?? {});
  if (recebidos.length !== criterios.length) throw new ErroFormato("quantidade de critérios");
  if (peca !== (typeof saida.peca_adequada === "boolean")) throw new ErroFormato("peca_adequada");
  if (!saida.resumo?.trim()) throw new ErroFormato("resumo vazio");
  for (const c of criterios) {
    const a = saida.criterios[chaveCriterio(c.id)];
    if (!a) throw new ErroFormato(`critério ${c.id} ausente`);
    if (!c.valores.some((v) => centavos(v) === centavos(a.pontos)))
      throw new ErroFormato(`critério ${c.id} com valor fora da lista`);
    if (!a.justificativa?.trim()) throw new ErroFormato(`critério ${c.id} sem justificativa`);
  }
  return saida;
}

export const somar = (saida: Saida) =>
  Object.values(saida.criterios).reduce((t, a) => t + centavos(a.pontos), 0) / 100;

const normalizar = (t: string) =>
  t.normalize("NFC").toLocaleLowerCase("pt-BR").replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ").trim();

/** A evidência precisa ser cópia literal, sem contar espaços e maiúsculas. */
export function evidenciaExiste(evidencia: string | null, resposta: string) {
  const trecho = normalizar(evidencia ?? "");
  return trecho.length > 0 && normalizar(resposta).includes(trecho);
}

export type Motivo =
  | "divergencia" | "evidencia_nao_encontrada" | "peca_inadequada" | "questao_desatualizada";

/** Junta as duas passagens: a primeira dá a nota, a segunda mede a estabilidade. */
export function consolidar(
  primeira: Saida, segunda: Saida, criterios: Criterio[], resposta: string, notaMaxima: number,
) {
  const motivos = new Set<Motivo>();
  const inadequada = primeira.peca_adequada === false;
  const divergencia = Math.abs(centavos(somar(primeira)) - centavos(somar(segunda))) / 100;
  if (divergencia > notaMaxima * 0.1 + 1e-9) motivos.add("divergencia");
  if (inadequada) motivos.add("peca_inadequada");
  else if (segunda.peca_adequada === false) motivos.add("divergencia");

  const linhas = criterios.map((c) => {
    const a = primeira.criterios[chaveCriterio(c.id)];
    const existe = evidenciaExiste(a.evidencia, resposta);
    if (!existe && (a.pontos > 0 || a.evidencia?.trim())) motivos.add("evidencia_nao_encontrada");
    const cheio = centavos(a.pontos) >= centavos(c.maximo);
    return {
      criterio_id: c.id,
      pontos: a.pontos,
      evidencia: existe ? a.evidencia : null,
      justificativa: a.justificativa.trim(),
      tipo_erro: cheio ? null : (a.tipo_erro ?? "resposta_incompleta"),
    };
  });
  // Peça errada zera a nota, mas só vale depois da revisão de uma pessoa.
  return { nota: inadequada ? 0 : somar(primeira), divergencia, motivos: [...motivos], criterios: linhas };
}
