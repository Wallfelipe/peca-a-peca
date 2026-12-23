import type { Metadata } from "next";
import Link from "next/link";
import { Resposta } from "@/componentes/resposta";
import { haQuanto, pontos } from "@/lib/formato";
import { buscarRevisao, listarFila, type Revisao } from "@/lib/revisoes";
import { exigirAdmin } from "@/lib/sessao";
import { Decisao } from "./decisao";

export const metadata: Metadata = { title: "Revisão" };

const MOTIVOS: Record<string, string> = {
  divergencia: "Notas divergentes",
  evidencia_nao_encontrada: "Trecho não encontrado",
  peca_inadequada: "Peça inadequada",
  questao_desatualizada: "Questão mudou durante a correção",
  contestacao: "Contestada por quem respondeu",
};

function explicar(motivo: string, r: Revisao) {
  switch (motivo) {
    case "divergencia":
      return r.divergencia > 0
        ? `As duas correções automáticas diferem em ${pontos(r.divergencia)}.`
        : "As duas correções automáticas discordam sobre a peça escolhida.";
    case "evidencia_nao_encontrada":
      return "A IA citou um trecho que não existe na resposta.";
    case "peca_inadequada":
      return "A IA considerou errada a peça escolhida, o que zera a nota. Se a peça estiver certa, use “Salvar nota ajustada” para valer a soma dos critérios.";
    case "questao_desatualizada":
      return "A situação da questão mudou enquanto a resposta era corrigida.";
    default:
      return null;
  }
}

export default async function PaginaRevisao({ searchParams }: PageProps<"/admin/revisao">) {
  const admin = await exigirAdmin();
  const { id, salva } = await searchParams;
  const fila = await listarFila();
  const escolhida = Number(id) || null;
  const atual = escolhida ?? fila[0]?.id;
  const r = atual ? await buscarRevisao(atual) : null;
  const agora = Date.now();
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-titulo-g">Revisão de correções</h1>
        <p role="status" className="text-cinza">
          {salva && "Decisão salva. "}
          {fila.length === 0 ? "Nenhuma correção para revisar."
            : fila.length === 1 ? "1 correção para revisar." : `${fila.length} correções para revisar.`}
        </p>
      </div>
      {(fila.length > 0 || escolhida) && (
        <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-12">
          {/* No celular aparece a fila ou a revisão, nunca as duas. */}
          <nav aria-label="Fila de revisão" className={escolhida ? "hidden lg:block" : ""}>
            <ul className="divide-y divide-linha border-y border-linha">
              {fila.map((f) => (
                <li key={f.id}>
                  <Link href={`/admin/revisao?id=${f.id}`} aria-current={f.id === atual ? "true" : undefined}
                    className="flex flex-col gap-1 border-l-2 border-transparent py-3 pl-3 hover:bg-quente lg:aria-[current]:border-caneta lg:aria-[current]:bg-quente">
                    <span className="font-semibold">{f.titulo}</span>
                    <span className="text-apoio">{f.motivos.map((m) => MOTIVOS[m] ?? m).join(", ")}</span>
                    <span className="text-apoio text-cinza">{haQuanto(new Date(f.criadoEm).getTime(), agora)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className={escolhida ? "" : "hidden lg:block"}>
            <Link href="/admin/revisao" className="elo mb-4 inline-flex min-h-11 items-center lg:hidden">Voltar à fila</Link>
            {r ? <Detalhe key={r.id} r={r} propria={r.autor === admin.id} />
              : <p>Esta revisão já foi resolvida ou não existe.</p>}
          </div>
        </div>
      )}
    </>
  );
}

function Detalhe({ r, propria }: { r: Revisao; propria: boolean }) {
  return (
    <article className="flex min-w-0 flex-col gap-8">
      <header className="flex flex-col gap-4">
        <h2 className="text-titulo-m">{r.titulo}</h2>
        <div className="flex flex-col gap-2 rounded-md bg-veu px-4 py-3">
          <p className="font-semibold">Por que está aqui</p>
          {r.motivos.map((m) => { const t = explicar(m, r); return t && <p key={m} className="text-pretty">{t}</p>; })}
          {r.contestacao && (
            <blockquote className="border-l-2 border-caneta pl-3 wrap-anywhere whitespace-pre-wrap">{r.contestacao}</blockquote>
          )}
        </div>
        {propria && (
          <p className="text-apoio text-cinza">Esta resposta é sua. O ideal é que outra pessoa revise.</p>
        )}
        <details>
          <summary className="cursor-pointer py-2 text-rotulo">Ver enunciado</summary>
          <p className="max-w-[75ch] font-serif whitespace-pre-wrap">{r.enunciado}</p>
        </details>
      </header>
      <div className="grid gap-8 xl:grid-cols-2">
        <section aria-labelledby="resposta" className="flex min-w-0 flex-col gap-3">
          <h3 id="resposta" className="text-titulo-p">Resposta</h3>
          <Resposta texto={r.resposta} evidencias={r.criterios.map((c) => c.evidencia)} />
        </section>
        <section aria-labelledby="espelho" className="flex min-w-0 flex-col gap-3">
          <h3 id="espelho" className="text-titulo-p">Espelho</h3>
          <p className="rounded-md bg-quente p-4 font-serif text-leitura whitespace-pre-wrap md:p-6">{r.espelho}</p>
        </section>
      </div>
      <Decisao r={{ id: r.id, criterios: r.criterios, notaAtual: r.notaAtual, notaMaxima: r.notaMaxima, contestacao: r.contestacao }} />
    </article>
  );
}
