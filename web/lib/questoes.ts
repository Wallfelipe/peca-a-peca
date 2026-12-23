import "server-only";
import { banco } from "./supabase";

// Só questões validadas aparecem. As pendentes também, com aviso na tela, no
// computador de desenvolvimento e enquanto MOSTRAR_PENDENTES=1 (fase de teste).
export const STATUS_VISIVEIS =
  process.env.NODE_ENV === "development" || process.env.MOSTRAR_PENDENTES === "1"
    ? ["validada", "pendente"] : ["validada"];

// Nunca inclua aqui texto_espelho, peca_esperada, temas nem criterios:
// o espelho só pode sair do servidor depois do envio.
const COLUNAS =
  "id, tipo, ordem, valor_maximo, limite_linhas, status_validacao, exames!inner(numero)";

export type Questao = {
  id: number;
  nome: string;
  exame: number;
  ordem: number;
  valor: number;
  limiteLinhas: number | null;
  pendente: boolean;
};

type Linha = {
  id: number;
  tipo: string;
  ordem: number;
  valor_maximo: number;
  limite_linhas: number | null;
  status_validacao: string;
  exames: { numero: number };
};

function converter(l: Linha): Questao {
  return {
    id: l.id,
    nome: l.tipo === "peca" ? "Peça" : `Questão ${l.ordem}`,
    exame: l.exames.numero,
    ordem: l.ordem,
    valor: Number(l.valor_maximo),
    limiteLinhas: l.limite_linhas,
    pendente: l.status_validacao === "pendente",
  };
}

export async function listarQuestoes(): Promise<Questao[]> {
  const { data, error } = await banco()
    .from("questoes")
    .select(COLUNAS)
    .in("status_validacao", STATUS_VISIVEIS);
  if (error) throw new Error(`Falha ao listar questões: ${error.message}`);
  return (data as unknown as Linha[])
    .map(converter)
    .sort((a, b) => b.exame - a.exame || a.ordem - b.ordem);
}

export async function buscarQuestao(id: number) {
  const { data, error } = await banco()
    .from("questoes")
    .select(`${COLUNAS}, enunciado`)
    .eq("id", id)
    .in("status_validacao", STATUS_VISIVEIS)
    .maybeSingle();
  if (error) throw new Error(`Falha ao ler a questão: ${error.message}`);
  if (!data) return null;
  const linha = data as unknown as Linha & { enunciado: string };
  return { ...converter(linha), enunciado: linha.enunciado };
}
