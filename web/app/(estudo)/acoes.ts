"use server";

import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { opcoesCookie } from "@/lib/env";
import { questoesRespondidas } from "@/lib/correcoes";
import { listarQuestoes } from "@/lib/questoes";
import { exigirPerfil } from "@/lib/sessao";

/**
 * Sorteia uma questão. Primeiro as que a pessoa nunca respondeu e, entre elas,
 * as que ainda não saíram neste navegador, para não repetir antes da hora.
 */
export async function sortear(tipo: "peca" | "questao") {
  const perfil = await exigirPerfil();
  const [todas, respondidas] = await Promise.all([listarQuestoes(), questoesRespondidas(perfil.id)]);
  const doTipo = todas.filter((q) => (q.ordem === 0) === (tipo === "peca")).map((q) => q.id);
  if (!doTipo.length) redirect("/provas");

  const loja = await cookies();
  const nome = `sorteio-${tipo === "peca" ? "peca" : "questao"}-${perfil.id}`;
  const sorteadas = (loja.get(nome)?.value ?? "").split(".").map(Number).filter((id) => doTipo.includes(id));

  const novas = doTipo.filter((id) => !respondidas.has(id));
  const base = novas.length ? novas : doTipo;
  let opcoes = base.filter((id) => !sorteadas.includes(id));
  let historico = sorteadas;
  if (!opcoes.length) {
    // Todas já saíram: recomeça, sem repetir a última em seguida.
    const ultima = sorteadas.at(-1);
    opcoes = base.length > 1 ? base.filter((id) => id !== ultima) : base;
    historico = [];
  }
  const id = opcoes[randomInt(opcoes.length)];
  loja.set(nome, [...historico, id].join("."), { ...opcoesCookie, path: "/", maxAge: 60 * 60 * 24 * 90 });
  redirect(`/escrever/${id}`);
}
