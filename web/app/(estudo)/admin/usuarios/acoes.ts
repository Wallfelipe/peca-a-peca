"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/sessao";
import { banco } from "@/lib/supabase";

export type EstadoPapel = { erro: string } | null;

/** Quem pode mudar o quê é conferido de novo no banco, em definir_papel. */
export async function mudarPapel(alvo: string, _: EstadoPapel, dados: FormData): Promise<EstadoPapel> {
  const admin = await exigirAdmin();
  const { error } = await banco().rpc("definir_papel", { alvo, autor: admin.id, novo: String(dados.get("papel") ?? "") });
  if (error) {
    console.error(`Mudança de papel: ${error.message}`);
    return { erro: "Não foi possível salvar. Recarregue a página e tente de novo." };
  }
  revalidatePath("/admin", "layout");
  return null;
}
