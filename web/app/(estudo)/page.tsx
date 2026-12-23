import Link from "next/link";
import { sortear } from "./acoes";
import { Rascunhos } from "@/componentes/rascunhos";
import { Status } from "@/componentes/status";
import { listarTentativas, ultimasCorrecoes } from "@/lib/correcoes";
import { escolherParaRefazer } from "@/lib/refazer";
import { pontos, unidade } from "@/lib/formato";
import { listarQuestoes, type Questao } from "@/lib/questoes";
import { exigirPerfil } from "@/lib/sessao";

const resumo = (q: Questao | undefined) =>
  q ? ` · ${pontos(q.valor)} ${unidade(q.valor)}${q.limiteLinhas ? `, até ${q.limiteLinhas} linhas` : ""}` : "";

export default async function Inicio() {
  const perfil = await exigirPerfil();
  const [questoes, historico, tentativas] = await Promise.all([
    listarQuestoes(), ultimasCorrecoes(perfil.id), listarTentativas(perfil.id),
  ]);
  const paraRefazer = escolherParaRefazer(tentativas, new Date());
  const pergunta = questoes.find((q) => q.ordem > 0);
  const peca = questoes.find((q) => q.ordem === 0);

  const modos = [
    {
      titulo: "Treine perguntas", rotulo: `Questões discursivas${resumo(pergunta)}`,
      texto: "Pratique respostas objetivas com indicação de fundamento legal e correção pelo espelho.",
      acao: "Treinar perguntas", tipo: "questao" as const, todas: "Ver todas as questões",
      lista: "/provas?tipo=questoes", fundo: "", botao: "botao-principal",
    },
    {
      titulo: "Treine peças", rotulo: `Peça prático-profissional${resumo(peca)}`,
      texto: "Estruture endereçamento, cabimento, mérito e pedidos em folha pautada como na prova real.",
      acao: "Treinar peças", tipo: "peca" as const, todas: "Ver todas as peças",
      lista: "/provas?tipo=pecas", fundo: "bg-quente", botao: "botao-secundario",
    },
  ];

  return (
    <>
      <h1 className="text-titulo-g text-balance">O que vamos treinar hoje?</h1>

      <section aria-label="Modos de treino" className="grid gap-4 md:grid-cols-2 md:gap-6">
        {modos.map((m) => (
          <article key={m.titulo} className={`flex flex-col justify-between gap-4 rounded-lg border border-linha p-6 md:gap-6 lg:p-8 ${m.fundo}`}>
            <div className="flex flex-col gap-1 md:gap-2">
              <p className="text-rotulo-p text-cinza tabular-nums md:text-rotulo">{m.rotulo}</p>
              <h2 className="text-titulo-m">{m.titulo}</h2>
              <p className="text-pretty">{m.texto}</p>
            </div>
            <div className="flex flex-col gap-2 pt-1 lg:flex-row lg:flex-wrap lg:items-center lg:gap-6 lg:pt-2">
              <form action={sortear.bind(null, m.tipo)} className="flex flex-col">
                <button className={`botao ${m.botao}`}>{m.acao}</button>
              </form>
              <Link href={m.lista} className="elo flex min-h-11 items-center justify-center text-rotulo">{m.todas}</Link>
            </div>
          </article>
        ))}
      </section>

      {paraRefazer.length > 0 && (
        <section aria-labelledby="refazer" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="refazer" className="text-titulo-m">Para refazer hoje</h2>
            <p className="text-cinza">Responda de novo sem olhar o espelho e veja o que melhorou.</p>
          </div>
          <ul className="divide-y divide-linha border-y border-linha">
            {paraRefazer.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-4 py-3">
                <div className="flex flex-col gap-1">
                  <span>{t.titulo}</span>
                  <span className="text-apoio text-cinza tabular-nums">Última nota: {pontos(t.nota!)} de {pontos(t.notaMaxima)}</span>
                </div>
                <Link href={`/escrever/${t.questaoId}`} aria-label={`Refazer ${t.titulo}`} className="botao botao-secundario shrink-0">Refazer</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="correcoes" className="flex flex-col gap-4">
        <h2 id="correcoes" className="text-titulo-m">Últimas correções</h2>
        {historico.length ? (
          <ul className="divide-y divide-linha border-y border-linha">
            {historico.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-4 py-4 md:gap-8">
                <div className="flex flex-1 flex-col gap-1 md:flex-row md:justify-between">
                  <Link href={`/correcao/${h.id}`} className="underline decoration-linha underline-offset-4 hover:decoration-grafite">{h.titulo}</Link>
                  {h.nota !== null && (
                    <span className="text-apoio text-cinza tabular-nums md:text-corpo md:text-grafite">
                      {pontos(h.nota)} de {pontos(h.valor)}
                    </span>
                  )}
                </div>
                <Status status={h.status} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-y border-linha py-4 text-cinza">Suas correções aparecem aqui depois do primeiro envio.</p>
        )}
      </section>

      <Rascunhos usuario={perfil.id} />
    </>
  );
}
