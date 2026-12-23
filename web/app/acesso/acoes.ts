"use server";

import { redirect } from "next/navigation";
import { garantirPerfil } from "@/lib/sessao";
import { clienteSessao } from "@/lib/supabase";

export type EstadoAcesso = { erro?: string; aviso?: string; email?: string; nome?: string; reenviar?: boolean };

const retorno = () => new URL("/acesso/confirmar", process.env.SITE_URL || "http://localhost:3000").href;

const MUITAS = "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";

export async function entrar(_: EstadoAcesso, dados: FormData): Promise<EstadoAcesso> {
  const email = String(dados.get("email") ?? "").trim();
  const senha = String(dados.get("senha") ?? "");
  if (dados.get("intencao") === "reenviar") return reenviar(email);
  if (!email || !senha) return { erro: "Preencha o e-mail e a senha.", email };

  const supabase = await clienteSessao();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) {
    if (error.status === 429) return { erro: MUITAS, email };
    if (error.code === "invalid_credentials")
      return { erro: "E-mail ou senha não conferem.", email };
    if (error.code === "email_not_confirmed")
      return { erro: "Falta confirmar seu e-mail. Abra o link que enviamos para você.", email, reenviar: true };
    console.error("Falha no login:", error.code, error.status);
    return { erro: "Não conseguimos entrar agora. Tente de novo em instantes.", email };
  }
  if (!(await garantirPerfil(data.user))) {
    await supabase.auth.signOut({ scope: "local" });
    return { erro: "Sua conta ainda não tem um perfil. Peça a liberação a quem administra.", email };
  }
  redirect("/");
}

export async function criarConta(_: EstadoAcesso, dados: FormData): Promise<EstadoAcesso> {
  const nome = String(dados.get("nome") ?? "").trim().slice(0, 120);
  const email = String(dados.get("email") ?? "").trim();
  const senha = String(dados.get("nova-senha") ?? "");
  if (dados.get("intencao") === "reenviar") return { ...(await reenviar(email)), nome };
  if (!nome || !email) return { erro: "Preencha seu nome e seu e-mail.", nome, email };
  if (senha.length < 8) return { erro: "A senha precisa de pelo menos 8 caracteres.", nome, email };

  const supabase = await clienteSessao();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: senha,
    options: { data: { nome }, emailRedirectTo: retorno() },
  });
  // Quem já tem conta recebe a mesma resposta, para não revelar quem está cadastrado.
  if (error && error.code !== "user_already_exists")
    return { erro: explicar(error, "Não conseguimos criar sua conta agora. Tente de novo em instantes."), nome, email };
  if (data.session && data.user) {
    // Só acontece se a confirmação de e-mail estiver desligada no Supabase.
    await garantirPerfil(data.user);
    redirect("/");
  }
  return {
    aviso: "Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, sua conta passa por aprovação antes do primeiro treino. Se você já tem conta, use a aba Entrar.",
    nome, email, reenviar: true,
  };
}

async function reenviar(email: string): Promise<EstadoAcesso> {
  if (!email) return { erro: "Preencha seu e-mail." };
  const supabase = await clienteSessao();
  const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: retorno() } });
  if (error)
    return { erro: explicar(error, "Não conseguimos reenviar agora. Tente de novo em instantes."), email, reenviar: true };
  return { aviso: "Se houver um cadastro esperando confirmação, enviamos um novo link. Confira também o spam.", email, reenviar: true };
}

function explicar(error: { code?: string; status?: number }, padrao: string) {
  if (error.status === 429) return MUITAS;
  if (error.code === "signup_disabled") return "A criação de contas está fechada no momento.";
  if (error.code === "weak_password") return "Essa senha é fácil de adivinhar. Escolha outra.";
  if (error.code === "email_address_invalid" || error.code === "validation_failed") return "Confira o e-mail digitado.";
  console.error("Falha no cadastro:", error.code, error.status);
  if (error.code === "email_address_not_authorized") return "Ainda não conseguimos enviar e-mails para esse endereço.";
  return padrao;
}

export async function sair() {
  const supabase = await clienteSessao();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/acesso");
}
