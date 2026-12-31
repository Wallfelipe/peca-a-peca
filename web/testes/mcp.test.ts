import assert from "node:assert/strict";
import { test } from "node:test";
import { autorizado, percentil, resumirExecucoes, somarErros, type Execucao } from "../lib/mcp/calculos.ts";

const token = "a".repeat(32);

test("só entra com o token exato", () => {
  assert.equal(autorizado(`Bearer ${token}`, token), true);
  for (const errado of [null, "", token, "Bearer ", `Bearer ${token}b`, `Bearer ${token.slice(1)}`, `Basic ${token}`])
    assert.equal(autorizado(errado, token), false);
});

test("sem token configurado, ou curto demais, ninguém entra", () => {
  assert.equal(autorizado("Bearer ", undefined), false);
  assert.equal(autorizado("Bearer undefined", undefined), false);
  assert.equal(autorizado("Bearer curto", "curto"), false);
});

const e = (status: Execucao["status"], seg: number | null, extra: Partial<Execucao> = {}): Execucao => ({
  workflow: "corrigir", status, etapa_erro: null, mensagem_erro: null, tokens_entrada: 100, tokens_saida: 10,
  iniciado_em: "2026-12-23T12:00:00Z",
  finalizado_em: seg === null ? null : new Date(Date.UTC(2026, 11, 23, 12) + seg * 1000).toISOString(), ...extra,
});

test("a taxa ignora o que está em andamento e o tempo ignora falhas", () => {
  const [r] = resumirExecucoes([
    e("sucesso", 10), e("sucesso", 20), e("falha", 900, { etapa_erro: "correcao", tokens_entrada: null, tokens_saida: null }),
    e("em_andamento", null),
  ]);
  assert.deepEqual(r, {
    processo: "corrigir", execucoes: 4, sucessos: 2, falhas: 1, em_andamento: 1, taxa_sucesso: 0.667,
    mediana_segundos: 15, p95_segundos: 19.5, tokens: 330, falhas_por_etapa: { correcao: 1 },
  });
});

test("sem nada finalizado, taxa e tempo ficam vazios em vez de zero", () => {
  const [r] = resumirExecucoes([e("em_andamento", null)]);
  assert.equal(r.taxa_sucesso, null);
  assert.equal(r.mediana_segundos, null);
  assert.equal(percentil([], 0.5), null);
  assert.deepEqual(resumirExecucoes([]), []);
});

test("soma o mesmo erro de várias pessoas e ordena por pontos", () => {
  const l = (tipo_erro: string, pontos_perdidos: number) => ({ tipo_erro, ocorrencias: 1, respostas_afetadas: 1, pontos_perdidos });
  assert.deepEqual(somarErros([l("cabimento", 0.1), l("tese_ausente", 0.6), l("cabimento", 0.2)]), [
    { tipo_erro: "tese_ausente", ocorrencias: 1, respostas_afetadas: 1, pontos_perdidos: 0.6 },
    { tipo_erro: "cabimento", ocorrencias: 2, respostas_afetadas: 2, pontos_perdidos: 0.3 },
  ]);
});
