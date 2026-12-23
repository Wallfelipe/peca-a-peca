import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buscarProva, listarProvas } from "@/lib/admin";
import { pontos, unidade } from "@/lib/formato";
import { exigirAdmin } from "@/lib/sessao";
import { Situacao } from "./situacao";

export const metadata: Metadata = { title: "Conferir prova" };

export default async function Conferir({ params }: PageProps<"/admin/provas/[id]">) {
  await exigirAdmin();
  const id = Number((await params).id);
  const q = Number.isSafeInteger(id) && id > 0 ? await buscarProva(id) : null;
  if (!q) notFound();
  const todas = await listarProvas();
  const posicao = todas.findIndex((p) => p.id === q.id);
  const proxima = [...todas.slice(posicao + 1), ...todas.slice(0, posicao)].find((p) => p.situacao === "pendente");
  return (
    <article className="flex min-w-0 flex-col gap-8">
      <header className="flex flex-col gap-2">
        <Link href="/admin/provas" className="elo inline-flex min-h-11 items-center self-start text-rotulo">Todas as provas</Link>
        <h1 className="text-titulo-g">{q.nome}, {q.exame}º Exame</h1>
        <p className="text-cinza">{pontos(q.valor)} {unidade(q.valor)} · {q.temas.join(", ")}</p>
      </header>
      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="enunciado" className="flex min-w-0 flex-col gap-3">
          <h2 id="enunciado" className="text-titulo-p">Enunciado</h2>
          <p className="font-serif text-leitura wrap-anywhere whitespace-pre-wrap">{q.enunciado}</p>
        </section>
        <section aria-labelledby="espelho" className="flex min-w-0 flex-col gap-3">
          <h2 id="espelho" className="text-titulo-p">Espelho</h2>
          {q.pecaEsperada && <p><span className="text-cinza">Peça esperada:</span> {q.pecaEsperada}</p>}
          <p className="rounded-md bg-quente p-4 font-serif text-leitura wrap-anywhere whitespace-pre-wrap md:p-6">{q.espelho}</p>
        </section>
      </div>
      <section aria-labelledby="criterios" className="flex flex-col gap-3">
        <h2 id="criterios" className="text-titulo-p">Critérios</h2>
        <ol className="divide-y divide-linha border-y border-linha">
          {q.criterios.map((c) => (
            <li key={c.id} className="flex flex-col gap-1 py-3 md:flex-row md:justify-between md:gap-8">
              <span className="text-pretty">{c.descricao}</span>
              <span className="shrink-0 text-apoio text-cinza tabular-nums md:max-w-56 md:text-right">{c.valores.map(pontos).join(" / ")}</span>
            </li>
          ))}
        </ol>
      </section>
      <Situacao key={q.id} id={q.id} situacao={q.situacao} nota={q.nota} />
      {proxima && (
        <Link href={`/admin/provas/${proxima.id}`} className="elo inline-flex min-h-11 items-center self-start">
          Próximo pendente: {proxima.nome}, {proxima.exame}º Exame
        </Link>
      )}
    </article>
  );
}
