import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env, opcoesCookie } from "./lib/env";

/** Renova a sessão e manda quem não entrou para /acesso. O papel e a aprovação são conferidos nas páginas. */
export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  // Clientes MCP não têm sessão. A própria rota confere o token.
  if (pathname === "/api/mcp") return NextResponse.next();
  // Se o endereço de retorno não estiver liberado no Supabase, o link de
  // confirmação cai na página inicial. Daqui ele segue para o lugar certo.
  if (pathname === "/" && (searchParams.has("code") || searchParams.has("error_code"))) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/acesso/confirmar";
    return NextResponse.redirect(destino);
  }
  let resposta = NextResponse.next({ request });
  const supabase = createServerClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), {
    cookieOptions: opcoesCookie,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (novos, cabecalhos) => {
        novos.forEach(({ name, value }) => request.cookies.set(name, value));
        resposta = NextResponse.next({ request });
        novos.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options));
        Object.entries(cabecalhos ?? {}).forEach(([k, v]) => resposta.headers.set(k, v));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims && pathname !== "/acesso" && pathname !== "/acesso/confirmar") {
    return NextResponse.redirect(new URL("/acesso", request.url));
  }
  return resposta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
