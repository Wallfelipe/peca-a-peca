import { createMcpHandler } from "@modelcontextprotocol/server";
import { autorizado } from "@/lib/mcp/calculos";
import { criarServidor } from "@/lib/mcp/servidor";

const mcp = createMcpHandler(criarServidor, {
  maxRequestBodySize: 64 * 1024,
  onerror: (erro) => console.error(`MCP: ${erro.message}`),
});

/** Quem tem o token lê espelhos e históricos: ele é do admin, não de quem estuda. */
async function atender(request: Request) {
  if (!autorizado(request.headers.get("authorization"), process.env.MCP_TOKEN)) {
    return Response.json({ erro: "Token ausente ou inválido" }, { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  }
  return mcp.fetch(request);
}

export { atender as GET, atender as POST, atender as DELETE };
