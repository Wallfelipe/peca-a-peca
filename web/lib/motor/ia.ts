import "server-only";
import { env } from "../env";
import { ErroFormato } from "./validar";

const TENTATIVAS = 3;
const LIMITE_MS = 180_000;

export const MODELO = () => process.env.LLM_MODEL || "gpt-6.2-sol";
export type Consumo = { entrada: number; saida: number };

class ErroTemporario extends Error {}

async function repetir<T>(fazer: () => Promise<T>): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fazer();
    } catch (erro) {
      const vale = erro instanceof ErroTemporario || erro instanceof ErroFormato;
      if (!vale || i === TENTATIVAS) throw erro;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
    }
  }
}

async function chamar(rota: string, corpo: object) {
  const base = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
  let resposta: Response;
  try {
    resposta = await fetch(`${base}/${rota}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env("OPENAI_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(LIMITE_MS),
    });
    // O corpo do erro pode repetir a resposta da pessoa, então só o código sai daqui.
    if (!resposta.ok) {
      const texto = `OpenAI respondeu HTTP ${resposta.status}`;
      throw resposta.status === 429 || resposta.status >= 500 ? new ErroTemporario(texto) : new Error(texto);
    }
    return await resposta.json();
  } catch (erro) {
    if (erro instanceof ErroTemporario || !(erro instanceof TypeError || erro instanceof DOMException)) throw erro;
    throw new ErroTemporario("Sem conexão com a OpenAI");
  }
}

export async function gerarEmbeddings(textos: string[], consumo: Consumo): Promise<number[][]> {
  const r = await repetir(() => chamar("embeddings", { model: "text-embedding-3-small", input: textos }));
  consumo.entrada += r.usage?.total_tokens ?? 0;
  return (r.data as { index: number; embedding: number[] }[])
    .sort((a, b) => a.index - b.index).map((d) => d.embedding);
}

/** Pede uma saída no formato do esquema e só devolve se `conferir` aceitar. */
export function gerarEstruturado<T>(
  p: { instrucoes: string; dados: string; esquema: object; conferir: (saida: T) => T },
  consumo: Consumo,
): Promise<T> {
  return repetir(async () => {
    const r = await chamar("responses", {
      model: MODELO(),
      instructions: p.instrucoes,
      input: p.dados,
      store: false,
      text: { format: { type: "json_schema", name: "correcao", strict: true, schema: p.esquema } },
    });
    consumo.entrada += r.usage?.input_tokens ?? 0;
    consumo.saida += r.usage?.output_tokens ?? 0;
    if (r.status !== "completed") throw new ErroFormato("resposta incompleta da IA");
    const partes = (r.output as { type: string; content?: { type: string; text?: string }[] }[])
      .filter((o) => o.type === "message").flatMap((o) => o.content ?? []);
    if (partes.some((c) => c.type === "refusal")) throw new Error("A IA recusou a correção");
    let saida: T;
    try {
      saida = JSON.parse(partes.filter((c) => c.type === "output_text").map((c) => c.text).join(""));
    } catch {
      throw new ErroFormato("JSON inválido");
    }
    return p.conferir(saida);
  });
}
