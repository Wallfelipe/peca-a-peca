"use server";

import { revalidatePath } from "next/cache";
import { SITUACOES } from "@/lib/admin";
import { exigirAdmin } from "@/lib/sessao";
import { banco } from "@/lib/supabase";

export type EstadoProva = { erro?: string; salvo?: boolean };

export async function salvarSituacao(id: number, _: EstadoProva, dados: FormData): Promise<EstadoProva> {
  await exigirAdmin();
  const situacao = String(dados.get("situacao") ?? "");
  const nota = String(dados.get("nota") ?? "").trim().slice(0, 2000);
  if (!Number.isSafeInteger(id) || !Object.hasOwn(SITUACOES, situacao)) return { erro: "Escolha uma situação." };
  if (situacao === "desatualizada" && !nota) return { erro: "Explique o que mudou na lei ou na jurisprudência." };
  const { data, error } = await banco().from("questoes")
    .update({ status_validacao: situacao, nota_atualizacao: nota || null }).eq("id", id).select("id");
  if (error || !data.length) {
    console.error(`Situação da questão ${id}: ${error?.message ?? "não encontrada"}`);
    return { erro: "Não foi possível salvar. Tente de novo." };
  }
  revalidatePath("/admin", "layout");
  return { salvo: true };
}
