import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { garantirPerfil } from "@/lib/sessao";
import { clienteSessao } from "@/lib/supabase";

/** Destino do link de confirmação enviado por e-mail. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const ir = (destino: string) => NextResponse.redirect(new URL(destino, request.url));
  const codigo = q.get("code");
  const token = q.get("token_hash");
  const supabase = await clienteSessao();

  if (codigo) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(codigo);
    // O Supabase só emite o código depois de confirmar o e-mail. A troca falha
    // quando o link abre em outro navegador, e aí basta entrar com a senha.
    if (error || !data.user) return ir("/acesso?motivo=confirmado");
    return ir((await garantirPerfil(data.user)) ? "/" : "/acesso?motivo=perfil");
  }
  if (token) {
    const tipo = (q.get("type") === "signup" ? "signup" : "email") satisfies EmailOtpType;
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: token, type: tipo });
    if (error || !data.user) return ir("/acesso?motivo=link");
    return ir((await garantirPerfil(data.user)) ? "/" : "/acesso?motivo=perfil");
  }
  return ir("/acesso?motivo=link");
}
