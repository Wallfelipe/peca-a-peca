import "server-only";
import type { User } from "@supabase/supabase-js";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { banco, clienteSessao } from "./supabase";

/** admin gerencia, user treina, pending_approval espera a aprovação de um admin. */
export type Papel = "admin" | "user" | "pending_approval";
export type Perfil = { id: string; nome: string; papel: Papel; suspenso: boolean };

export async function buscarPerfil(id: string): Promise<Perfil | null> {
  const { data, error } = await banco()
    .from("perfis")
    .select("id, nome, papel, papel_alterado_em")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Falha ao ler o perfil: ${error.message}`);
  if (!data) return null;
  // Voltou a pendente por decisão de um admin, e não por ser conta nova.
  const suspenso = data.papel === "pending_approval" && data.papel_alterado_em !== null;
  return { id: data.id, nome: data.nome, papel: data.papel as Papel, suspenso };
}

/**
 * Perfil de quem acabou de entrar. Quem se cadastrou pelo site ganha o perfil
 * aqui, já com o e-mail confirmado e sempre esperando aprovação. Só um
 * admin muda o papel.
 */
export async function garantirPerfil(usuario: User): Promise<Perfil | null> {
  const perfil = await buscarPerfil(usuario.id);
  if (perfil) return perfil;
  const nome = String(usuario.user_metadata?.nome ?? "").trim().slice(0, 120);
  if (!nome || !usuario.email_confirmed_at) return null;
  const { error } = await banco()
    .from("perfis")
    .upsert({ id: usuario.id, nome, papel: "pending_approval" }, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw new Error(`Falha ao criar o perfil: ${error.message}`);
  return buscarPerfil(usuario.id);
}

/** Só confere quem é. Não libera nada: use apenas na tela de espera. */
export const perfilDaSessao = cache(async (): Promise<Perfil> => {
  const supabase = await clienteSessao();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/acesso");
  const perfil = await buscarPerfil(data.user.id);
  if (!perfil) redirect("/acesso?motivo=perfil");
  return perfil;
});

/** Confere sessão e aprovação no servidor. Toda página e ação protegida começa por aqui. */
export async function exigirPerfil(): Promise<Perfil> {
  const perfil = await perfilDaSessao();
  if (perfil.papel !== "admin" && perfil.papel !== "user") redirect("/aguardando");
  return perfil;
}

/** Para quem não é admin, a página simplesmente não existe. */
export async function exigirAdmin(): Promise<Perfil> {
  const perfil = await exigirPerfil();
  if (perfil.papel !== "admin") notFound();
  return perfil;
}
