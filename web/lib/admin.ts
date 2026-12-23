import "server-only";
import type { Papel } from "./sessao";
import { banco } from "./supabase";

// Tudo aqui lê dados de outras pessoas. Só chame depois de exigirAdmin().

export type Usuario = {
  id: string; nome: string; email: string; papel: Papel; suspenso: boolean; criadoEm: string; respostas: number;
};

async function emails(): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await banco().auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Falha ao ler os e-mails: ${error.message}`);
    data.users.forEach((u) => mapa.set(u.id, u.email ?? ""));
    if (data.users.length < 1000) return mapa;
  }
}

export async function listarUsuarios(): Promise<Usuario[]> {
  const [{ data, error }, porId] = await Promise.all([
    banco().from("perfis").select("id, nome, papel, criado_em, papel_alterado_em, submissoes(count)").order("criado_em"),
    emails(),
  ]);
  if (error) throw new Error(`Falha ao listar as pessoas: ${error.message}`);
  return (data as any[]).map((p) => ({
    id: p.id, nome: p.nome, email: porId.get(p.id) ?? "", papel: p.papel, criadoEm: p.criado_em,
    suspenso: p.papel === "pending_approval" && p.papel_alterado_em !== null,
    respostas: p.submissoes[0]?.count ?? 0,
  }));
}

/** O que espera uma decisão do admin, para as abas mostrarem. */
export async function contarPendencias() {
  const contar = { count: "exact", head: true } as const;
  const [usuarios, provas, revisoes] = await Promise.all([
    banco().from("perfis").select("id", contar).eq("papel", "pending_approval").is("papel_alterado_em", null),
    banco().from("questoes").select("id", contar).eq("status_validacao", "pendente"),
    banco().from("revisoes").select("id, correcoes!inner(submissoes!inner(origem))", contar)
      .eq("status", "pendente").eq("correcoes.submissoes.origem", "estudante"),
  ]);
  const erro = usuarios.error ?? provas.error ?? revisoes.error;
  if (erro) throw new Error(`Falha ao contar pendências: ${erro.message}`);
  return { usuarios: usuarios.count ?? 0, provas: provas.count ?? 0, revisoes: revisoes.count ?? 0 };
}

export const SITUACOES = { pendente: "Pendente", validada: "Validada", desatualizada: "Desatualizada" } as const;
export type Situacao = keyof typeof SITUACOES;

export type ItemProva = { id: number; exame: number; ordem: number; nome: string; situacao: Situacao };

const nomear = (q: { tipo: string; ordem: number }) => (q.tipo === "peca" ? "Peça" : `Questão ${q.ordem}`);

export async function listarProvas(): Promise<ItemProva[]> {
  const { data, error } = await banco().from("questoes")
    .select("id, tipo, ordem, status_validacao, exames!inner(numero)");
  if (error) throw new Error(`Falha ao listar as provas: ${error.message}`);
  return (data as any[])
    .map((q) => ({ id: q.id, exame: q.exames.numero, ordem: q.ordem, nome: nomear(q), situacao: q.status_validacao }))
    .sort((a, b) => b.exame - a.exame || a.ordem - b.ordem);
}

export async function buscarProva(id: number) {
  const { data, error } = await banco().from("questoes")
    .select("id, tipo, ordem, enunciado, peca_esperada, texto_espelho, valor_maximo, temas, status_validacao, " +
      "nota_atualizacao, exames!inner(numero), criterios(id, ordem, descricao, valores_permitidos)")
    .eq("id", id).maybeSingle();
  if (error) throw new Error(`Falha ao ler a questão: ${error.message}`);
  if (!data) return null;
  const q = data as any;
  return {
    id: q.id as number, exame: q.exames.numero as number, nome: nomear(q),
    enunciado: q.enunciado as string, pecaEsperada: q.peca_esperada as string | null, espelho: q.texto_espelho as string,
    valor: Number(q.valor_maximo), temas: q.temas as string[], situacao: q.status_validacao as Situacao,
    nota: q.nota_atualizacao as string | null,
    criterios: (q.criterios as any[]).sort((a, b) => a.ordem - b.ordem).map((c) => ({
      id: c.id as number, descricao: c.descricao as string,
      valores: c.valores_permitidos.map(Number).sort((a: number, b: number) => a - b) as number[],
    })),
  };
}
