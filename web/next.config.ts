import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// O .env fica na raiz do repositório, junto dos scripts de carga.
const env = path.join(import.meta.dirname, "..", ".env");
if (existsSync(env)) process.loadEnvFile(env);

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
