import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// O .env fica na raiz do repositório, junto dos scripts de carga.
const env = path.join(import.meta.dirname, "..", ".env");
if (existsSync(env)) process.loadEnvFile(env);

// Publicar sem isto quebraria o login ou mandaria o link de confirmação para localhost.
if (process.env.VERCEL_ENV === "production") {
  const faltam = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SERVICE_ROLE_KEY", "OPENAI_API_KEY", "SITE_URL"]
    .filter((nome) => !process.env[nome]);
  if (faltam.length) throw new Error(`Preencha na Vercel, em Production: ${faltam.join(", ")}`);
  if (!process.env.SITE_URL!.startsWith("https://")) throw new Error("SITE_URL precisa começar com https://");
}

const nextConfig: NextConfig = {
  // Toda página depende da sessão, então não há o que pré-renderizar.
  cacheComponents: false,
  outputFileTracingIncludes: { "/*": ["./prompts/*.md"] },
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
