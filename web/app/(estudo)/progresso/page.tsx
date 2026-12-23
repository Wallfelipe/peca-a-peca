import type { Metadata } from "next";
import Link from "next/link";
import { errosRecorrentes, listarTentativas } from "@/lib/correcoes";
import { ERROS } from "@/lib/erros";
import { pontos, unidade } from "@/lib/formato";
import { resumir, type Exame, type Ponto } from "@/lib/progresso";
import { exigirPerfil } from "@/lib/sessao";

export const metadata: Metadata = { title: "Progresso" };

const porcento = (v: number) => `${Math.round(v * 100)}%`;
const respostas = (n: number) => `${n} ${n === 1 ? "resposta" : "respostas"}`;

export default async function Progresso() {
  const perfil = await exigirPerfil();
  const [tentativas, erros] = await Promise.all([listarTentativas(perfil.id), errosRecorrentes(perfil.id)]);
  const r = resumir(tentativas);
  if (!r.respostas)
    return (
      <div>
        <h1 className="text-titulo-g">Seu progresso</h1>
        <p className="mt-3 max-w-[70ch] text-cinza">
          Sua evolução e os erros que se repetem aparecem aqui depois da primeira correção.
        </p>
        <Link href="/provas" className="botao botao-principal mt-6 w-full sm:w-auto">Escolher questão</Link>
      </div>
    );
  const pior = erros[0];
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="text-titulo-g">Seu progresso</h1>
        <p className="max-w-[60ch] font-serif text-leitura-g text-pretty">
          {pior
            ? `O que mais tira pontos é “${ERROS[pior.tipo] ?? pior.tipo}”: ${pontos(pior.pontos)} ${unidade(pior.pontos)} em ${respostas(pior.respostas)}.`
            : "Nenhum erro nas suas últimas respostas."}
        </p>
        <p className="text-cinza tabular-nums">
          {respostas(r.respostas)} com nota definitiva · {porcento(r.aproveitamento)} dos pontos possíveis
        </p>
      </div>

      {erros.length > 0 && (
        <section aria-labelledby="erros" className="flex flex-col gap-4">
          <h2 id="erros" className="text-titulo-m">Erros que se repetem</h2>
          <ul className="flex flex-col gap-4">
            {erros.map((e) => (
              <li key={e.tipo} className="flex flex-col gap-1">
                <span className="flex flex-wrap justify-between gap-x-4">
                  <span>{ERROS[e.tipo] ?? e.tipo}</span>
                  <span className="text-apoio text-cinza tabular-nums">{pontos(e.pontos)} {unidade(e.pontos)} em {respostas(e.respostas)}</span>
                </span>
                <span aria-hidden className="h-2 min-w-1 rounded-sm bg-caneta" style={{ width: `${(e.pontos / pior.pontos) * 100}%` }} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-8 md:gap-12 lg:grid-cols-2">
        <Evolucao dados={r.evolucao} />
        <ExameCompleto exame={r.exame} />
      </div>
      <p className="text-apoio text-cinza">
        Os pontos e os erros contam só a última tentativa de cada questão. Correções aguardando revisão não entram.
      </p>
    </>
  );
}

function Evolucao({ dados }: { dados: Ponto[] }) {
  const x = (i: number) => (dados.length === 1 ? 50 : (i / (dados.length - 1)) * 100);
  const y = (v: number) => 100 - v * 100;
  return (
    <section aria-labelledby="evolucao" className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="evolucao" className="text-titulo-m">Evolução das notas</h2>
        <p className="text-apoio text-cinza">
          {dados.length === 1 ? "Sua primeira resposta." : `Últimas ${dados.length} respostas, da mais antiga para a mais nova.`} A linha tracejada marca 60%, o mínimo para aprovação.
        </p>
      </div>
      <div aria-hidden className="grid grid-cols-[auto_1fr] gap-x-3 pt-2 text-apoio text-cinza tabular-nums">
        <div className="relative w-10">
          {[1, 0.6, 0].map((v) => <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(v)}%` }}>{porcento(v)}</span>)}
        </div>
        <div className="relative mx-2 h-48 border-y border-linha">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <line x1="0" x2="100" y1="40" y2="40" stroke="var(--color-cinza)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
            <polyline fill="none" stroke="var(--color-caneta)" strokeWidth="2" vectorEffect="non-scaling-stroke"
              points={dados.map((d, i) => `${x(i)},${y(d.percentual)}`).join(" ")} />
          </svg>
          {dados.map((d, i) => (
            <span key={d.id} title={`${d.titulo}: ${porcento(d.percentual)}`} style={{ left: `${x(i)}%`, top: `${y(d.percentual)}%` }}
              className="absolute size-2.5 -translate-1/2 rounded-[9999px] border-2 border-branco bg-caneta" />
          ))}
        </div>
      </div>
      <details>
        <summary className="py-2 text-rotulo">Ver as notas</summary>
        <ol className="divide-y divide-linha border-y border-linha">
          {dados.map((d) => (
            <li key={d.id} className="flex justify-between gap-4 py-2">
              <Link href={`/correcao/${d.id}`} className="underline decoration-linha underline-offset-4 hover:decoration-grafite">{d.titulo}</Link>
              <span className="tabular-nums">{porcento(d.percentual)}</span>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}

function ExameCompleto({ exame }: { exame: Exame | null }) {
  return (
    <section aria-labelledby="exame" className="flex min-w-0 flex-col gap-4">
      <h2 id="exame" className="text-titulo-m">{exame ? `Último exame completo, ${exame.numero}º` : "Último exame completo"}</h2>
      {exame ? (
        <table className="w-full border-y border-linha tabular-nums">
          <tbody className="divide-y divide-linha">
            {exame.itens.map((i) => (
              <tr key={i.ordem}>
                <th scope="row" className="py-2 text-left font-normal">{i.ordem ? `Questão ${i.ordem}` : "Peça"}</th>
                <td className="py-2 text-right">{pontos(i.nota)} de {pontos(i.maxima)}</td>
              </tr>
            ))}
            <tr className="font-semibold">
              <th scope="row" className="py-2 text-left">Total</th>
              <td className="py-2 text-right">{pontos(exame.total)} de {pontos(exame.maximo)}</td>
            </tr>
          </tbody>
        </table>
      ) : (
        <p className="border-y border-linha py-4 text-pretty text-cinza">
          Responda a peça e as 4 questões do mesmo exame para ver sua nota de 0 a 10.
        </p>
      )}
    </section>
  );
}
