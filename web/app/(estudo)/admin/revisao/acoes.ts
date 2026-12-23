"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirAdmin } from "@/lib/sessao";
import { banco } from "@/lib/supabase";

export type EstadoRevisao = { erro: string } | null;

export async function resolver(_: EstadoRevisao, dados: FormData): Promise<EstadoRevisao> {
  const admin = await exigirAdmin();
  const revisao = Number(dados.get("revisao"));
  const decisao = dados.get("decisao") === "alterada" ? "alterada" : "mantida";
  const comentario = String(dados.get("comentario") ?? "").trim().slice(0, 2000);
  if (!Number.isSafeInteger(revisao)) return { erro: "Revisão inválida. Recarregue a página." };
  const pontos = Object.fromEntries(
    [...dados].filter(([k]) => k.startsWith("criterio-")).map(([k, v]) => [k.slice(9), Number(v)]));
  // As regras de nota ficam no banco, para valer em qualquer caminho.
  const { error } = await banco().rpc("resolver_revisao", {
    revisao, revisor: admin.id, nova_decisao: decisao, texto: comentario,
    pontos: decisao === "alterada" ? pontos : null,
  });
  if (error) {
    if (error.code === "55000") return { erro: "Esta revisão já foi resolvida por outra pessoa." };
    if (error.message.includes("comentário")) return { erro: "Escreva um comentário explicando a decisão." };
    if (error.message.includes("nenhum ponto")) return { erro: "Nenhum ponto mudou. Use “Manter nota” ou ajuste um critério." };
    console.error(`Revisão ${revisao}: ${error.message}`);
    return { erro: "Não foi possível salvar. Tente de novo." };
  }
  revalidatePath("/admin/revisao");
  redirect("/admin/revisao?salva=1");
}
