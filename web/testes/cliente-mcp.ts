// Cliente MCP de demonstração. Com o site rodando: npm run mcp
// Outro endereço: npm run mcp -- https://…/api/mcp
import { existsSync } from "node:fs";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const env = new URL("../../.env", import.meta.url);
if (existsSync(env)) process.loadEnvFile(env);
const endereco = new URL(process.argv[2] ?? "http://localhost:3000/api/mcp");
const token = process.env.MCP_TOKEN;
if (!token) throw new Error("Preencha MCP_TOKEN no arquivo .env");

const cliente = new Client({ name: "demonstracao", version: "1.0.0" });
await cliente.connect(new StreamableHTTPClientTransport(endereco, {
  requestInit: { headers: { Authorization: `Bearer ${token}` } },
}));
const { tools } = await cliente.listTools();
console.log("Ferramentas:", tools.map((t) => t.name).join(", "));

type Conteudo = { type: string; text?: string }[];
async function chamar(name: string, args: Record<string, unknown>) {
  const r = await cliente.callTool({ name, arguments: args });
  const texto = (r.content as Conteudo).map((c) => c.text ?? "").join("\n");
  console.log(`\n${name} ${JSON.stringify(args)}${r.isError ? " (erro)" : ""}\n${texto.slice(0, 900)}${texto.length > 900 ? "\n…" : ""}`);
  return { texto, erro: !!r.isError };
}

await chamar("buscar_fundamento", { consulta: "quem pode propor ação direta de inconstitucionalidade" });
const espelho = await chamar("buscar_espelho", { exame: 38, ordem: 4 });
if (!espelho.erro) {
  await chamar("buscar_questoes_similares", { questao_id: JSON.parse(espelho.texto).questao_id, limite: 3 });
}
await chamar("consultar_historico", {});
await chamar("consultar_execucoes", { dias: 30 });
await cliente.close();
