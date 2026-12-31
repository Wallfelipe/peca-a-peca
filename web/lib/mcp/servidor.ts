import "server-only";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import * as consultas from "./consultas";

const leitura = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const id = z.number().int().positive();
const limite = (padrao: number, maximo: number) => z.number().int().min(1).max(maximo).default(padrao);

const texto = (t: string, isError = false) => ({ content: [{ type: "text" as const, text: t }], isError });

/** Registra uso e tempo de cada chamada, sem os argumentos. O detalhe da falha fica só no servidor. */
async function responder(ferramenta: string, consultar: () => Promise<unknown>) {
  const inicio = Date.now();
  try {
    const dados = await consultar();
    console.info(`MCP ${ferramenta}: ok em ${Date.now() - inicio} ms`);
    return dados === null ? texto("Questão não encontrada.", true) : texto(JSON.stringify(dados, null, 2));
  } catch (erro) {
    console.error(`MCP ${ferramenta} falhou: ${erro instanceof Error ? erro.message : "erro desconhecido"}`);
    return texto("A consulta falhou. Tente de novo em instantes.", true);
  }
}

export function criarServidor() {
  const servidor = new McpServer({ name: "peca-a-peca", version: "1.0.0" }, {
    instructions: "Consultas do Peça a Peça, treino da 2ª fase da OAB em Direito Constitucional. " +
      "Todas só leem. Questão com status_validacao 'pendente' ainda não foi conferida por uma pessoa: avise ao citá-la. " +
      "Responda só com base nos dados devolvidos e diga quando não houver dados.",
  });

  servidor.registerTool("buscar_fundamento", {
    title: "Buscar fundamento",
    description: "Busca por significado na base vetorial e traz até 5 trechos de lei, com norma, dispositivo e similaridade. " +
      "Lista vazia quer dizer que nada parecido foi encontrado.",
    inputSchema: z.object({
      consulta: z.string().trim().min(3).max(500).describe("O que procurar, em português"),
      tipo: z.enum(["legislacao", "sumula"]).default("legislacao"),
    }),
    annotations: leitura,
  }, ({ consulta, tipo }) => responder("buscar_fundamento", () => consultas.buscarFundamento(consulta, tipo)));

  servidor.registerTool("buscar_espelho", {
    title: "Buscar espelho",
    description: "Traz o espelho oficial e os critérios de uma questão. Informe questao_id, ou exame e ordem.",
    inputSchema: z.object({
      questao_id: id.optional(),
      exame: id.optional().describe("Número do exame, como 38"),
      ordem: z.number().int().min(0).max(4).optional().describe("0 para a peça, 1 a 4 para as questões"),
    }),
    annotations: leitura,
  }, async ({ questao_id, exame, ordem }) => {
    if (questao_id !== undefined) return responder("buscar_espelho", () => consultas.buscarEspelho({ questao_id }));
    if (exame === undefined || ordem === undefined) return texto("Informe questao_id, ou exame e ordem.", true);
    return responder("buscar_espelho", () => consultas.buscarEspelho({ exame, ordem }));
  });

  servidor.registerTool("buscar_questoes_similares", {
    title: "Buscar questões similares",
    description: "Lista as questões com enunciado mais parecido com o de uma questão, com exame e temas.",
    inputSchema: z.object({ questao_id: id, limite: limite(5, 20) }),
    annotations: leitura,
  }, (p) => responder("buscar_questoes_similares", () => consultas.buscarQuestoesSimilares(p.questao_id, p.limite)));

  servidor.registerTool("consultar_historico", {
    title: "Consultar histórico de erros",
    description: "Erros recorrentes em correções confirmadas, do que mais tira pontos para o que menos tira. " +
      "Conta só a última tentativa de cada questão. Sem usuario_id, soma todas as pessoas.",
    inputSchema: z.object({ usuario_id: z.uuid().optional(), limite: limite(5, 11) }),
    annotations: leitura,
  }, (p) => responder("consultar_historico", () => consultas.consultarHistorico(p.usuario_id, p.limite)));

  servidor.registerTool("consultar_execucoes", {
    title: "Consultar execuções",
    description: "Monitoramento: taxa de sucesso, falhas por etapa, tempo e tokens de cada processo no período, " +
      "e as execuções mais recentes. O filtro de status vale só para a lista, não para o resumo.",
    inputSchema: z.object({
      dias: z.number().int().min(1).max(90).default(7),
      status: z.enum(["em_andamento", "sucesso", "falha"]).optional(),
      limite: limite(10, 50),
    }),
    annotations: leitura,
  }, (p) => responder("consultar_execucoes", () => consultas.consultarExecucoes(p.dias, p.status, p.limite)));

  return servidor;
}
