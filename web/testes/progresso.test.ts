import assert from "node:assert/strict";
import { test } from "node:test";
import { resumir, type TentativaProva } from "../lib/progresso.ts";

const t = (id: string, questaoId: number, dia: number, nota: number | null, extra: Partial<TentativaProva> = {}): TentativaProva => ({
  id, questaoId, status: "corrigida", criadoEm: `2026-12-${String(dia).padStart(2, "0")}T15:00:00Z`, nota,
  notaMaxima: 1.25, titulo: id, exame: 45, ordem: questaoId, ...extra,
});

test("sem respostas, tudo zerado", () => {
  assert.deepEqual(resumir([]), { respostas: 0, aproveitamento: 0, evolucao: [], exame: null });
});

test("nota provisória, falha e resposta curta não entram", () => {
  const r = resumir([t("ok", 1, 1, 1), t("prov", 2, 2, 0, { status: "aguardando_revisao" }), t("falhou", 3, 3, null, { status: "falhou" })]);
  assert.equal(r.respostas, 1);
  assert.equal(r.aproveitamento, 0.8);
});

test("o aproveitamento usa só a última tentativa e pesa pelo valor", () => {
  const r = resumir([t("nova", 1, 5, 1.25), t("velha", 1, 1, 0), t("peca", 0, 2, 2.5, { notaMaxima: 5 })]);
  assert.equal(r.respostas, 3);
  assert.equal(r.aproveitamento, 3.75 / 6.25);
  assert.deepEqual(r.evolucao.map((p) => p.id), ["velha", "peca", "nova"]);
});

test("a evolução mostra as últimas 8", () => {
  const r = resumir(Array.from({ length: 10 }, (_, i) => t(`${i}`, i, i + 1, 1)));
  assert.deepEqual(r.evolucao.map((p) => p.id), ["2", "3", "4", "5", "6", "7", "8", "9"]);
});

test("exame completo: os 5 itens, o terminado por último", () => {
  const exame = (n: number, dia: number, nota: number) => [0, 1, 2, 3, 4].map((o) =>
    t(`${n}-${o}`, n * 10 + o, dia, nota, { exame: n, ordem: o, notaMaxima: o ? 1.25 : 5 }));
  assert.equal(resumir(exame(45, 1, 0.1).slice(1)).exame, null);
  const r = resumir([...exame(45, 9, 0.1), ...exame(47, 2, 1)]).exame!;
  assert.deepEqual([r.numero, r.total, r.maximo, r.itens.length], [45, 0.5, 10, 5]);
});
