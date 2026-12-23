import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { env, opcoesCookie } from "./env";

/** Cliente da pessoa conectada. Lê só o que as regras do banco liberam para ela. */
export async function clienteSessao() {
  const loja = await cookies();
  return createServerClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), {
    cookieOptions: opcoesCookie,
    cookies: {
      getAll: () => loja.getAll(),
      setAll: (novos) => {
        try {
          novos.forEach(({ name, value, options }) => loja.set(name, value, options));
        } catch {
          // Páginas não podem gravar cookies. Quem renova a sessão é o proxy.ts.
        }
      },
    },
  });
}

/** Acesso total, sem as regras por usuário. Para gravar, corrigir, revisar e ler questões. Use só depois de exigirPerfil(). */
export function banco() {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
