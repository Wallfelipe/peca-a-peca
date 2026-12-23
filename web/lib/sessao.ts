import "server-only";
import type { User } from "@supabase/supabase-js";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { banco, clienteSessao } from "./supabase";

export type Perfil = { id: string; nome: string; papel: "estudante" | "revisor" };

export async function buscarPerfil(id: string): Promise<Perfil | null> {
  const { data, error } = await banco()
    .from("perfis")
    .select("id, nome, papel")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Falha ao ler o perfil: ${error.message}`);
  return data as Perfil | null;
}

/**
 * Perfil de quem acabou de entrar. Quem se cadastrou pelo site ganha o perfil
 * aqui, já com o e-mail confirmado e sempre como estudante. Revisor só é
 * definido no banco.
 */
export async function garantirPerfil(usuario: User): Promise<Perfil | null> {
  const perfil = await buscarPerfil(usuario.id);
  if (perfil) return perfil;
  const nome = String(usuario.user_metadata?.nome ?? "").trim().slice(0, 120);
  if (!nome || !usuario.email_confirmed_at) return null;
  const { error } = await banco()
    .from("perfis")
    .upsert({ id: usuario.id, nome, papel: "estudante" }, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw new Error(`Falha ao criar o perfil: ${error.message}`);
  return buscarPerfil(usuario.id);
}

/** Confere sessão e perfil no servidor. Toda página protegida começa por aqui. */
export const exigirPerfil = cache(async (): Promise<Perfil> => {
  const supabase = await clienteSessao();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/acesso");
  const perfil = await buscarPerfil(data.user.id);
  if (!perfil) redirect("/acesso?motivo=perfil");
  return perfil;
});

/** Para quem não é revisor, a página simplesmente não existe. */
export async function exigirRevisor(): Promise<Perfil> {
  const perfil = await exigirPerfil();
  if (perfil.papel !== "revisor") notFound();
  return perfil;
}
