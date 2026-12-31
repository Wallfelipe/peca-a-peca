import type { Metadata } from "next";
import Link from "next/link";
import { taxa, type Dia, type Parte } from "@/lib/indicadores";
import { lerPainel } from "@/lib/monitoramento";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Monitoramento" };

const PERIODOS = [7, 30];
const ORIGENS = { estudante: "Treinos", avaliacao: "Avaliação" } as const;
const PROCESSOS: Record<string, string> = { corrigir: "Correção", indexar: "Indexação" };
const ETAPAS: Record<string, string> = {
  registro: "Registro", legislacao: "Busca de fundamentos", correcao: "Correção pela IA", conferencia: "Conferência",
  tempo_esgotado: "Tempo esgotado", embeddings: "Embeddings", desconhecida: "Desconhecida",
};

const porcento = (p: Parte) => { const t = taxa(p); return t === null ? "—" : `${Math.round(t * 100)}%`; };
const seg = (v: number | null) => (v === null ? "—" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s`);
const contar = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
const dataHora = (iso: string) => new Date(iso).toLocaleString("pt-BR", {
  timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
});
const diaCurto = (dia: string) => dia.slice(8) + "/" + dia.slice(5, 7);

export default async function Monitoramento({ searchParams }: PageProps<"/admin/monitoramento">) {
  await exigirAdmin();
  const p = await searchParams;
  const dias = PERIODOS.find((d) => String(d) === p.dias) ?? 7;
  const origem = p.origem === "avaliacao" ? "avaliacao" : "estudante";
  const r = await lerPainel(dias, origem);
  const qualidade = r.rodadas[0];
  const elo = (o: string, d: number) => `/admin/monitoramento?origem=${o}&dias=${d}`;
  return (
    <>
      <div className="flex flex-col gap-4">
        <h1 className="text-titulo-g">Monitoramento</h1>
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          <Filtro nome="Origem das correções" itens={Object.entries(ORIGENS).map(([o, nome]) => ({ nome, href: elo(o, dias), atual: o === origem }))} />
          <Filtro nome="Período" itens={PERIODOS.map((d) => ({ nome: `Últimos ${d} dias`, href: elo(origem, d), atual: d === dias }))} />
        </div>
        {r.incompleto && <p className="rounded-md bg-veu px-4 py-3">Há mais registros do que o painel consegue ler. Os números cobrem só os mais recentes.</p>}
      </div>

      <dl className="grid border-y border-linha sm:grid-cols-2 lg:grid-cols-4">
        <Indicador nome="Taxa de sucesso" valor={porcento(r.sucesso)} meta="Meta: 95%"
          detalhe={`${r.sucesso.parte} de ${contar(r.sucesso.total, "execução", "execuções")}`} />
        <Indicador nome="Tempo mediano" valor={seg(r.tempo.mediana)} detalhe={r.tempo.total ? `95% em até ${seg(r.tempo.p95)}` : "Nenhuma correção"} />
        <Indicador nome="Enviadas para revisão" valor={porcento(r.revisao)}
          detalhe={`${r.revisao.parte} de ${contar(r.revisao.total, "correção", "correções")}`} />
        <Indicador nome="Qualidade" valor={qualidade ? porcento(qualidade) : "—"} meta="Meta: 90%"
          detalhe={qualidade ? `${qualidade.parte} de ${contar(qualidade.total, "caso de teste", "casos de teste")}` : "Nenhuma rodada"} />
      </dl>

      <Grafico serie={r.serie} />

      <div className="grid gap-8 md:gap-12 lg:grid-cols-2">
        <section aria-labelledby="outros" className="flex min-w-0 flex-col gap-4">
          <h2 id="outros" className="text-titulo-m">Outros indicadores</h2>
          <table className="w-full border-y border-linha tabular-nums">
            <tbody className="divide-y divide-linha">
              <Linha nome="Correções com fonte do RAG" valor={porcento(r.rag)} detalhe={`${r.rag.parte} de ${r.rag.total} · meta 90%`} />
              <Linha nome="Revisões que mantiveram a nota" valor={porcento(r.concordancia)} detalhe={`${r.concordancia.parte} de ${r.concordancia.total} · meta 80%`} />
              <Linha nome="Tempo mediano, questão" valor={seg(r.tempoQuestao.mediana)} detalhe={contar(r.tempoQuestao.total, "correção", "correções")} />
              <Linha nome="Tempo mediano, peça" valor={seg(r.tempoPeca.mediana)} detalhe={contar(r.tempoPeca.total, "correção", "correções")} />
              <Linha nome="Tokens por correção" valor={r.tokensPorCorrecao?.toLocaleString("pt-BR") ?? "—"} detalhe="média" />
            </tbody>
          </table>
        </section>
        <section aria-labelledby="etapas" className="flex min-w-0 flex-col gap-4">
          <h2 id="etapas" className="text-titulo-m">Falhas por etapa</h2>
          {r.etapas.length ? (
            <table className="w-full border-y border-linha tabular-nums">
              <tbody className="divide-y divide-linha">
                {r.etapas.map((e) => <Linha key={e.etapa} nome={ETAPAS[e.etapa] ?? e.etapa} valor={String(e.falhas)} />)}
              </tbody>
            </table>
          ) : <p className="border-y border-linha py-4 text-cinza">Nenhuma falha de correção no período.</p>}
        </section>
      </div>

      <section aria-labelledby="falhas" className="flex min-w-0 flex-col gap-4">
        <h2 id="falhas" className="text-titulo-m">Falhas recentes</h2>
        {r.falhasRecentes.length ? (
          <Tabela cabecalho={["Quando", "Processo", "Etapa", "Mensagem"]}
            linhas={r.falhasRecentes.map((f) => ({ id: f.id, celulas: [
              dataHora(f.iniciado_em), PROCESSOS[f.workflow] ?? f.workflow,
              ETAPAS[f.etapa_erro ?? "desconhecida"] ?? f.etapa_erro, f.mensagem_erro ?? "—",
            ] }))} />
        ) : <p className="border-y border-linha py-4 text-cinza">Nenhuma falha no período.</p>}
      </section>

      <section aria-labelledby="qualidade" className="flex min-w-0 flex-col gap-4">
        <h2 id="qualidade" className="text-titulo-m">Qualidade por versão do prompt</h2>
        {r.rodadas.length ? (
          <Tabela cabecalho={["Quando", "Versão", "Modelo", "Casos aprovados"]}
            linhas={r.rodadas.map((q) => ({ id: q.rodada, celulas: [dataHora(q.quando), q.versao, q.modelo, `${q.parte} de ${q.total}`] }))} />
        ) : <p className="border-y border-linha py-4 text-cinza">Nenhuma rodada. Rode “npm run avaliar” para medir a qualidade.</p>}
      </section>
    </>
  );
}

function Filtro({ nome, itens }: { nome: string; itens: { nome: string; href: string; atual: boolean }[] }) {
  return (
    <nav aria-label={nome} className="flex gap-5">
      {itens.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.atual ? "true" : undefined}
          className="flex min-h-11 items-center text-rotulo text-cinza underline decoration-transparent decoration-2 underline-offset-8 hover:text-grafite aria-[current]:text-grafite aria-[current]:decoration-caneta">
          {i.nome}
        </Link>
      ))}
    </nav>
  );
}

function Indicador({ nome, valor, detalhe, meta }: { nome: string; valor: string; detalhe: string; meta?: string }) {
  return (
    <div className="flex flex-col gap-1 border-linha py-4 not-first:border-t sm:px-6 sm:nth-2:border-t-0 sm:even:border-l lg:not-first:border-t-0 lg:not-first:border-l lg:first:pl-0">
      <dt className="text-rotulo text-cinza">{nome}</dt>
      <dd className="text-titulo-g tabular-nums">{valor}</dd>
      <dd className="text-apoio text-cinza tabular-nums">{detalhe}{meta && <span className="block">{meta}</span>}</dd>
    </div>
  );
}

function Linha({ nome, valor, detalhe }: { nome: string; valor: string; detalhe?: string }) {
  return (
    <tr>
      <th scope="row" className="py-2 pr-4 text-left font-normal">{nome}</th>
      <td className="py-2 text-right">
        <span className="font-semibold">{valor}</span>
        {detalhe && <span className="block text-apoio text-cinza">{detalhe}</span>}
      </td>
    </tr>
  );
}

function Tabela({ cabecalho, linhas }: { cabecalho: string[]; linhas: { id: string | number; celulas: (string | null)[] }[] }) {
  return (
    <div className="overflow-x-auto border-y border-linha" tabIndex={0} role="group" aria-label="Tabela com rolagem">
      <table className="w-full min-w-[560px] text-left tabular-nums">
        <thead>
          <tr>{cabecalho.map((c) => <th key={c} scope="col" className="py-2 pr-6 text-rotulo text-cinza">{c}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-linha border-t border-linha">
          {linhas.map((l) => (
            <tr key={l.id}>{l.celulas.map((c, i) => <td key={i} className="py-3 pr-6 align-top">{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Grafico({ serie }: { serie: Dia[] }) {
  const maior = Math.max(1, ...serie.map((d) => d.sucessos + d.falhas));
  const denso = serie.length > 10;
  return (
    <section aria-labelledby="dias" className="flex min-w-0 flex-col gap-4">
      <h2 id="dias" className="text-titulo-m">Execuções por dia</h2>
      <p aria-hidden className="flex gap-6 text-apoio">
        <span className="flex items-center gap-2"><span className="size-3 rounded-sm bg-grafite" />Sucesso</span>
        <span className="flex items-center gap-2"><span className="size-3 rounded-sm bg-caneta" />Falha</span>
      </p>
      <div aria-hidden className={`flex border-b border-linha ${denso ? "gap-1" : "gap-3 sm:gap-6"}`}>
        {serie.map((d) => {
          const total = d.sucessos + d.falhas;
          return (
            <div key={d.dia} title={`${diaCurto(d.dia)}: ${d.sucessos} com sucesso, ${d.falhas} com falha`}
              className="flex h-48 min-w-0 flex-1 flex-col items-center justify-end">
              {total > 0 && <span className="pb-1 text-apoio tabular-nums">{total}</span>}
              <span className="w-full max-w-16 bg-caneta" style={{ height: `${(d.falhas / maior) * 80}%` }} />
              <span className="w-full max-w-16 bg-grafite" style={{ height: `${(d.sucessos / maior) * 80}%` }} />
            </div>
          );
        })}
      </div>
      <div aria-hidden className={`flex text-apoio text-cinza tabular-nums ${denso ? "justify-between" : "gap-3 sm:gap-6"}`}>
        {denso ? <><span>{diaCurto(serie[0].dia)}</span><span>{diaCurto(serie.at(-1)!.dia)}</span></>
          : serie.map((d) => <span key={d.dia} className="min-w-0 flex-1 text-center">{diaCurto(d.dia)}</span>)}
      </div>
      <details>
        <summary className="py-2 text-rotulo">Ver os números</summary>
        <Tabela cabecalho={["Dia", "Sucesso", "Falha"]}
          linhas={serie.filter((d) => d.sucessos + d.falhas > 0).map((d) => ({ id: d.dia, celulas: [diaCurto(d.dia), String(d.sucessos), String(d.falhas)] }))} />
      </details>
    </section>
  );
}
