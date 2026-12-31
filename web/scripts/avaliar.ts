// Avaliação de qualidade. Corrige os casos de avaliacao/casos.json com o mesmo
// motor do site e confere se a nota caiu na faixa esperada. Gasta IA.
//   npm run avaliar                      todos os casos, com resultado gravado
//   npm run avaliar -- --simular-falha   um caso com chave inválida, para registrar uma falha
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const raiz = new URL("../../", import.meta.url);
const env = new URL(".env", raiz);
if (existsSync(env)) process.loadEnvFile(env);
const simular = process.argv.includes("--simular-falha");
if (simular) process.env.OPENAI_API_KEY = "chave-invalida-de-teste";

// Só depois do .env, porque o motor lê as chaves.
const { banco } = await import("../lib/supabase.ts");
const { corrigir, VERSAO_PROMPT } = await import("../lib/motor/corrigir.ts");
const { MODELO } = await import("../lib/motor/ia.ts");

const SIMULTANEOS = 3;
type Caso = { codigo: string; exame: number; ordem: number; descricao: string; texto: string; nota_minima: number; nota_maxima: number };
const casos: Caso[] = JSON.parse(readFileSync(new URL("avaliacao/casos.json", raiz), "utf8"));

function ok<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(`Banco: ${error.message}`);
  return data as NonNullable<T>;
}
const db = banco();
const questoes = new Map((ok(await db.from("questoes").select("id, ordem, exames!inner(numero)")) as unknown as
  { id: number; ordem: number; exames: { numero: number } }[]).map((q) => [`${q.exames.numero}-${q.ordem}`, q.id]));
const questaoDe = (c: Caso) => {
  const id = questoes.get(`${c.exame}-${c.ordem}`);
  if (!id) throw new Error(`Caso ${c.codigo}: questão não encontrada`);
  return id;
};

/** Nota da correção, ou null se o motor falhou. */
async function avaliar(c: Caso) {
  const envio = ok(await db.from("submissoes").insert({
    chave_idempotencia: randomUUID(), questao_id: questaoDe(c), texto: c.texto, origem: "avaliacao",
  }).select("id").single());
  await corrigir(envio.id);
  const s = ok(await db.from("submissoes").select("status, correcoes(nota_ia)").eq("id", envio.id).single()) as unknown as
    { status: string; correcoes: { nota_ia: number } | null };
  return { submissao: envio.id as string, status: s.status, nota: s.correcoes ? Number(s.correcoes.nota_ia) : null };
}

if (simular) {
  const r = await avaliar(casos[0]);
  console.log(`Falha simulada: a submissão terminou como "${r.status}".`);
  process.exit(r.status === "falhou" ? 0 : 1);
}

const ids = new Map(ok(await db.from("casos_avaliacao").upsert(casos.map((c) => ({
  codigo: c.codigo, questao_id: questaoDe(c), descricao: c.descricao, texto: c.texto,
  nota_minima: c.nota_minima, nota_maxima: c.nota_maxima,
})), { onConflict: "codigo" }).select("id, codigo")).map((c) => [c.codigo as string, c.id as number]));

const rodada = randomUUID();
const fila = [...casos];
let aprovados = 0;
await Promise.all(Array.from({ length: SIMULTANEOS }, async () => {
  for (let c = fila.shift(); c; c = fila.shift()) {
    const r = await avaliar(c);
    const passou = r.nota !== null && r.nota >= c.nota_minima && r.nota <= c.nota_maxima;
    if (passou) aprovados++;
    ok(await db.from("resultados_avaliacao").insert({
      rodada, caso_id: ids.get(c.codigo), submissao_id: r.submissao, nota: r.nota, passou,
      versao_prompt: VERSAO_PROMPT, modelo: MODELO(),
    }).select("id"));
    console.log(`${passou ? "passou" : "FALHOU"}  ${c.codigo.padEnd(18)} nota ${r.nota ?? "—"}, esperado ${c.nota_minima} a ${c.nota_maxima} (${r.status})`);
  }
}));
console.log(`\n${aprovados} de ${casos.length} casos aprovados. Rodada ${rodada}.`);
