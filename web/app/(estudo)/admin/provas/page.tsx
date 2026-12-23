import type { Metadata } from "next";
import Link from "next/link";
import { listarProvas, SITUACOES } from "@/lib/admin";
import { STATUS_VISIVEIS } from "@/lib/questoes";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Gerenciar provas" };

export default async function GerenciarProvas() {
  await exigirAdmin();
  const itens = await listarProvas();
  const validadas = itens.filter((q) => q.situacao === "validada").length;
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-titulo-g">Provas</h1>
        <p className="max-w-[70ch] text-pretty text-cinza">
          {validadas} de {itens.length} itens validados. Abra um item, compare com o PDF oficial e marque a situação.{" "}
          {STATUS_VISIVEIS.includes("pendente")
            ? "Nesta fase de teste, os pendentes também aparecem para os usuários."
            : "Só os validados aparecem para os usuários."}
        </p>
      </div>
      <div className="flex flex-col gap-4">
        {[...Map.groupBy(itens, (q) => q.exame)].map(([exame, lista], i) => (
          <details key={exame} open={i === 0} className="border-b border-linha">
            <summary className="py-3">
              <span className="text-titulo-p">{exame}º Exame</span>
              <span className="ml-3 text-apoio text-cinza tabular-nums">{lista.filter((q) => q.situacao === "validada").length} de {lista.length} validados</span>
            </summary>
            <ul className="divide-y divide-linha border-t border-linha">
              {lista.map((q) => (
                <li key={q.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex flex-col gap-1 sm:flex-row sm:gap-8">
                    <span className="sm:w-24">{q.nome}</span>
                    <span className="text-apoio text-cinza">{SITUACOES[q.situacao]}</span>
                  </div>
                  <Link href={`/admin/provas/${q.id}`} aria-label={`Conferir ${q.nome}, ${exame}º Exame`}
                    className="botao botao-secundario shrink-0">Conferir</Link>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </>
  );
}
