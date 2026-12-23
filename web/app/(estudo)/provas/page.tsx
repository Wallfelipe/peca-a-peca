import type { Metadata } from "next";
import Link from "next/link";
import { pontos, unidade } from "@/lib/formato";
import { listarQuestoes } from "@/lib/questoes";
import { exigirPerfil } from "@/lib/sessao";

export const metadata: Metadata = { title: "Provas" };

const TIPOS = [
  { valor: undefined, nome: "Todas", href: "/provas" },
  { valor: "pecas", nome: "Peças", href: "/provas?tipo=pecas" },
  { valor: "questoes", nome: "Questões", href: "/provas?tipo=questoes" },
];

export default async function Provas({ searchParams }: PageProps<"/provas">) {
  await exigirPerfil();
  const { tipo } = await searchParams;
  const atual = TIPOS.find((t) => t.valor === tipo) ?? TIPOS[0];
  const questoes = (await listarQuestoes()).filter(
    (q) => !atual.valor || (atual.valor === "pecas") === (q.ordem === 0),
  );
  const exames = Map.groupBy(questoes, (q) => q.exame);
  return (
    <>
      <div className="flex flex-col gap-6">
        <h1 className="text-titulo-g">Provas anteriores</h1>
        <nav aria-label="Filtrar por tipo" className="flex flex-wrap gap-2">
          {TIPOS.map((t) => (
            <Link key={t.nome} href={t.href} aria-current={t === atual ? "true" : undefined}
              className="flex min-h-11 items-center rounded-md border border-linha px-4 text-rotulo text-cinza hover:bg-quente aria-[current=true]:border-caneta aria-[current=true]:bg-veu aria-[current=true]:text-grafite">
              {t.nome}
            </Link>
          ))}
        </nav>
      </div>
      {exames.size === 0 && (
        <p className="text-cinza">Nenhuma prova foi conferida ainda. Assim que a primeira for liberada, ela aparece aqui.</p>
      )}
      <div className="flex flex-col gap-4">
        {[...exames].map(([numero, itens], i) => (
          // Com filtro sobra pouco em cada exame, então todos ficam abertos.
          <details key={`${numero}-${atual.nome}`} open={i === 0 || atual.valor !== undefined} className="border-b border-linha">
            <summary className="py-3 text-titulo-m">{numero}º Exame</summary>
            <ul className="divide-y divide-linha border-t border-linha">
              {itens.map((q) => (
                <li key={q.id} className="flex items-center justify-between gap-4 py-4">
                  <div className="flex min-w-0 flex-col gap-1 md:flex-row md:items-center md:gap-8">
                    <span className="md:w-24">{q.nome}</span>
                    <span className="text-apoio text-cinza tabular-nums md:w-24">{pontos(q.valor)} {unidade(q.valor)}</span>
                    <span className="text-apoio text-cinza">Tema oculto até a correção</span>
                    {q.pendente && <span className="self-start rounded-sm bg-veu px-2 py-1 text-rotulo-p md:self-auto">Pendente de conferência</span>}
                  </div>
                  <Link href={`/escrever/${q.id}`} aria-label={`Praticar ${q.nome}, ${numero}º Exame`}
                    className="botao botao-secundario shrink-0">Praticar</Link>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </>
  );
}
