import assert from "node:assert/strict";
import { test } from "node:test";
import { agruparRodadas, calcular, taxa, type ExecucaoPainel } from "../lib/indicadores.ts";
import { resumirExecucoes } from "../lib/mcp/calculos.ts";

const agora = new Date("2026-12-31T15:00:00Z");
let id = 0;
const e = (iniciado: string, seg: number | null, extra: Partial<ExecucaoPainel> = {}): ExecucaoPainel => ({
  id: ++id, workflow: "corrigir", status: "sucesso", etapa_erro: null, mensagem_erro: null, tokens_entrada: 90, tokens_saida: 10,
  iniciado_em: iniciado, finalizado_em: seg === null ? null : new Date(Date.parse(iniciado) + seg * 1000).toISOString(),
  origem: "estudante", tipo: "questao", ...extra,
});

test("sem dados, os percentuais ficam vazios em vez de zero", () => {
  const r = calcular([], [], 7, agora);
  assert.equal(taxa(r.sucesso), null);
  assert.equal(r.tempo.mediana, null);
  assert.equal(r.tokensPorCorrecao, null);
  assert.equal(r.serie.length, 7);
});

test("a taxa ignora o que está em andamento, e a falha não entra no tempo nem nos tokens", () => {
  const r = calcular([
    e("2026-12-31T12:00:00Z", 10), e("2026-12-31T12:00:00Z", 30, { tipo: "peca", tokens_entrada: 290 }),
    e("2026-12-31T12:00:00Z", 600, { status: "falha", etapa_erro: "legislacao" }),
    e("2026-12-31T12:00:00Z", null, { status: "em_andamento" }), e("2026-12-31T12:00:00Z", 5, { workflow: "indexar" }),
  ], [], 7, agora);
  assert.deepEqual(r.sucesso, { parte: 2, total: 3 });
  assert.equal(r.tempo.mediana, 20);
  assert.equal(r.tempoPeca.mediana, 30);
  assert.equal(r.tokensPorCorrecao, 200);
  assert.deepEqual(r.etapas, [{ etapa: "legislacao", falhas: 1 }]);
});

test("a mediana não arredonda antes da hora", () => {
  const r = calcular([e("2026-12-31T12:00:00Z", 10.994), e("2026-12-31T12:00:00Z", 7.859)], [], 7, agora);
  assert.equal(r.tempo.mediana!.toFixed(1), "9.4");
});

test("o dia do gráfico é o de Brasília", () => {
  const r = calcular([e("2026-12-31T02:00:00Z", 5)], [], 2, agora);
  assert.deepEqual(r.serie, [{ dia: "2026-12-30", sucessos: 1, falhas: 0 }, { dia: "2026-12-31", sucessos: 0, falhas: 0 }]);
});

test("revisão, concordância e fontes contam por correção", () => {
  const r = calcular([], [
    { fontes: 3, revisoes: [{ origem: "sistema", decisao: "mantida" }, { origem: "contestacao", decisao: "alterada" }] },
    { fontes: 0, revisoes: [{ origem: "sistema", decisao: null }] }, { fontes: 1, revisoes: [] },
  ], 7, agora);
  assert.deepEqual(r.revisao, { parte: 2, total: 3 });
  assert.deepEqual(r.concordancia, { parte: 1, total: 2 });
  assert.deepEqual(r.rag, { parte: 2, total: 3 });
});

test("rodadas da mais nova para a mais antiga", () => {
  const l = (rodada: string, passou: boolean, criado_em: string) => ({ rodada, passou, criado_em, versao_prompt: "v1", modelo: "m" });
  const r = agruparRodadas([l("a", true, "2026-12-30T10:00:00Z"), l("b", true, "2026-12-31T10:00:00Z"), l("b", false, "2026-12-31T10:01:00Z")]);
  assert.deepEqual(r.map((x) => [x.rodada, x.parte, x.total]), [["b", 1, 2], ["a", 1, 1]]);
});

test("no MCP, a avaliação aparece como processo separado", () => {
  const r = resumirExecucoes([e("2026-12-31T12:00:00Z", 1), e("2026-12-31T12:00:00Z", 1, { origem: "avaliacao" })]);
  assert.deepEqual(r.map((p) => p.processo), ["corrigir", "corrigir (avaliação)"]);
});
