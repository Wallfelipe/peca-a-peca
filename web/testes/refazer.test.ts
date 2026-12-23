import assert from "node:assert/strict";
import { test } from "node:test";
import { diaBrasilia, escolherParaRefazer, situacaoRefazer, tentativaAnterior, type Tentativa } from "../lib/refazer.ts";

const t = (id: string, criadoEm: string, nota: number | null, extra: Partial<Tentativa> = {}): Tentativa =>
  ({ id, questaoId: 1, status: "corrigida", criadoEm, nota, notaMaxima: 1.25, ...extra });
const agora = new Date("2026-12-23T12:00:00Z");
const ids = (l: Tentativa[], quando = agora) => escolherParaRefazer(l, quando).map((x) => x.id);

test("o dia vira à meia-noite de Brasília, não de Londres", () => {
  assert.equal(diaBrasilia(new Date("2026-12-23T02:59:59Z")), "2026-12-22");
  const feita = t("a", "2026-12-22T23:30:00Z", 0.5); // 20h30 em Brasília
  assert.equal(situacaoRefazer(feita, [feita], new Date("2026-12-23T02:59:59Z")), "amanha");
  assert.equal(situacaoRefazer(feita, [feita], new Date("2026-12-23T03:00:00Z")), "disponivel");
});

test("fica fora: nota cheia, provisória, falha, curta e a de hoje", () => {
  const ontem = "2026-12-22T15:00:00Z";
  assert.deepEqual(ids([
    t("cheia", ontem, 1.25), t("provisoria", ontem, 0.5, { questaoId: 2, status: "aguardando_revisao" }),
    t("falhou", ontem, null, { questaoId: 3, status: "falhou" }), t("curta", ontem, null, { questaoId: 4, status: "insuficiente" }),
    t("hoje", "2026-12-23T11:00:00Z", 0, { questaoId: 5 }), t("zero", ontem, 0, { questaoId: 6 }),
  ]), ["zero"]);
});

test("refazer tira da lista, mas uma falha não", () => {
  const antiga = t("a", "2026-12-20T15:00:00Z", 0.5);
  assert.deepEqual(ids([antiga, t("b", "2026-12-23T10:00:00Z", null, { status: "processando" })]), []);
  assert.deepEqual(ids([antiga, t("b", "2026-12-23T10:00:00Z", null, { status: "falhou" })]), ["a"]);
  // Refeita ontem e ainda abaixo do máximo: volta só com a tentativa nova.
  assert.deepEqual(ids([antiga, t("b", "2026-12-22T15:00:00Z", 1)]), ["b"]);
});

test("no máximo 3, pelo menor aproveitamento", () => {
  const dia = "2026-12-21T15:00:00Z";
  assert.deepEqual(ids([
    t("q", dia, 1, { questaoId: 1 }), t("peca", dia, 2, { questaoId: 2, notaMaxima: 5 }),
    t("r", dia, 0.1, { questaoId: 3 }), t("s", dia, 0.6, { questaoId: 4 }),
  ]), ["r", "peca", "s"]);
});

test("compara com a última tentativa corrigida", () => {
  const a = t("a", "2026-12-20T15:00:00Z", 0.5), b = t("b", "2026-12-21T15:00:00Z", 0.8);
  const c = t("c", "2026-12-22T15:00:00Z", null, { status: "falhou" }), d = t("d", "2026-12-23T10:00:00Z", 1);
  assert.equal(tentativaAnterior(d, [a, b, c, d])?.id, "b");
  assert.equal(tentativaAnterior(a, [a, b, c, d]), null);
});
