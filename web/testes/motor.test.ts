// Rode com: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { marcar } from "../lib/marcar.ts";
import { lerCitacoes, numeroArtigo, temInciso } from "../lib/motor/citacoes.ts";
import {
  chaveCriterio, conferirFormato, consolidar, ErroFormato, esquema, evidenciaExiste, somar,
  type Criterio, type Saida,
} from "../lib/motor/validar.ts";

const criterios: Criterio[] = [
  { id: 1, item: "A", descricao: "a", valores: [0, 0.55, 0.65], maximo: 0.65 },
  { id: 2, item: "B", descricao: "b", valores: [0, 0.5, 0.6], maximo: 0.6 },
];
const resposta = "A lei é inconstitucional,\npois a competência é da União.";
const saida = (p1: number, p2: number, extra: Partial<Saida> = {}): Saida => ({
  peca_adequada: null, resumo: "r", recomendacao: "t",
  criterios: Object.fromEntries([p1, p2].map((pontos, i) => [chaveCriterio(i + 1), {
    evidencia: pontos ? "competência é da União" : null, justificativa: "j", pontos, tipo_erro: null,
  }])),
  ...extra,
});
const juntar = (a: Saida, b = a) => consolidar(a, b, criterios, resposta, 1.25);

test("soma sem erro de ponto flutuante", () => {
  assert.equal(somar(saida(0.65, 0.6)), 1.25);
  assert.equal(juntar(saida(0.55, 0.6)).nota, 1.15);
});

test("recusa valor fora da lista, critério faltando e peça trocada", () => {
  const conferir = (s: Saida, peca = false) => () => conferirFormato(s, criterios, peca);
  assert.throws(conferir(saida(0.6, 0.6)), ErroFormato);
  const faltando = saida(0.65, 0.6);
  delete faltando.criterios[chaveCriterio(2)];
  assert.throws(conferir(faltando), ErroFormato);
  assert.throws(conferir(saida(0.65, 0.6), true), ErroFormato);
  assert.doesNotThrow(conferir(saida(0.65, 0.6)));
});

test("esquema prende cada critério aos próprios valores", () => {
  const e = JSON.parse(JSON.stringify(esquema(criterios, false)));
  assert.deepEqual(e.properties.criterios.properties.criterio_2.properties.pontos.enum, [0, 0.5, 0.6]);
  assert.deepEqual(e.properties.criterios.required, ["criterio_1", "criterio_2"]);
});

test("evidência aceita outra quebra e caixa, mas não invenção", () => {
  assert.ok(evidenciaExiste("INCONSTITUCIONAL, pois a", resposta));
  assert.ok(!evidenciaExiste("competência é do Estado", resposta));
  assert.ok(!evidenciaExiste("  ", resposta));
});

test("motivos de revisão", () => {
  assert.deepEqual(juntar(saida(0.65, 0.6)).motivos, []);
  assert.deepEqual(juntar(saida(0.65, 0.6), saida(0.55, 0.6)).motivos, []); // 0,10 de 1,25
  assert.deepEqual(juntar(saida(0.65, 0.6), saida(0.65, 0)).motivos, ["divergencia"]);
  const inventada = saida(0.65, 0.6);
  inventada.criterios.criterio_1.evidencia = "trecho que não existe";
  const r = juntar(inventada);
  assert.deepEqual(r.motivos, ["evidencia_nao_encontrada"]);
  assert.equal(r.criterios[0].evidencia, null);
  const semTrecho = saida(0.65, 0);
  semTrecho.criterios.criterio_1.evidencia = null;
  assert.deepEqual(juntar(semTrecho).motivos, ["evidencia_nao_encontrada"]);
});

test("peça errada zera a nota e vai para revisão", () => {
  const r = juntar(saida(0.65, 0.6, { peca_adequada: false }));
  assert.equal(r.nota, 0);
  assert.deepEqual(r.motivos, ["peca_inadequada"]);
});

test("tipo de erro só quando faltam pontos", () => {
  const r = juntar(saida(0.65, 0.5));
  assert.equal(r.criterios[0].tipo_erro, null);
  assert.equal(r.criterios[1].tipo_erro, "resposta_incompleta");
});

test("marcação preserva o texto e numera trechos sobrepostos", () => {
  const partes = marcar(resposta, [
    { numero: 1, trecho: "é inconstitucional, pois" }, { numero: 2, trecho: "pois a competência" },
    { numero: 3, trecho: null }, { numero: 4, trecho: "a.*(" },
  ]);
  assert.equal(partes.map((p) => p.texto).join(""), resposta);
  assert.deepEqual(partes.find((p) => p.texto === "pois")?.numeros, [1, 2]);
  assert.deepEqual(marcar("", []), []);
});

test("lê os artigos citados no espelho", () => {
  const ler = (t: string) => lerCitacoes(t).map((c) => [c.norma, c.artigo, c.inciso].join(" ").trim());
  assert.deepEqual(ler("nos termos do Art. 5º, inciso LXXIII, da CRFB/88 (0,10)."), ["CF/88 5 LXXIII"]);
  assert.deepEqual(ler("no Art. 5º, caput, ou no Art. 37, caput, ambos da CRFB/88"), ["CF/88 5", "CF/88 37"]);
  assert.deepEqual(ler("Art. 103-A, § 3º, da CRFB/88 ou do Art. 7º da Lei nº 11.417/06 ou do Art. 988, inciso III, do CPC"),
    ["CF/88 103-A", "Lei 11.417/2006 7", "CPC 988 III"]);
  assert.deepEqual(ler("previsto no Art. 23 da Lei nº 12.016/12"), ["Lei 12.016/2009 23"]);
  assert.deepEqual(ler("O Art. 1º da Lei XX violou o Art. 22, inciso XII, da CRFB/88").at(-1), "CF/88 22 XII");
  assert.deepEqual(ler("a decisão afronta o direito de João (0,20)."), []);
  assert.equal(numeroArtigo("art. 5º"), "5");
  assert.equal(numeroArtigo("art. 103-A"), "103-A");
  assert.ok(temInciso("Art. 22\nXXVI – atividades", "XXVI") && !temInciso("XXVII – x", "XXVI"));
});
