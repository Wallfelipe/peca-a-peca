"use server";

import { revalidatePath } from "next/cache";
import { exigirPerfil } from "@/lib/sessao";
import { banco } from "@/lib/supabase";

export type EstadoContestacao = { erro: string } | null;

export async function contestar(envio: string, _: EstadoContestacao, dados: FormData): Promise<EstadoContestacao> {
  const perfil = await exigirPerfil();
  const motivo = String(dados.get("motivo") ?? "").trim();
  if (motivo.length < 10) return { erro: "Explique em uma frase o que você acha que está errado." };
  const { error } = await banco().rpc("contestar_correcao", {
    envio, pessoa: perfil.id, motivo: motivo.slice(0, 2000),
  });
  if (error) {
    if (error.code === "55000") return { erro: "Esta correção já foi contestada ou está em revisão." };
    console.error(`Contestação: ${error.message}`);
    return { erro: "Não foi possível enviar. Tente de novo." };
  }
  revalidatePath(`/correcao/${envio}`);
  return null;
}
