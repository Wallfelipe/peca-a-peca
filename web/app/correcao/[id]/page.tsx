import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Enunciado } from "@/componentes/enunciado";
import { Icone } from "@/componentes/icone";
import { Resposta } from "@/componentes/resposta";
import {
  buscarEnvio, buscarResultado, listarTentativas, pontosPorCriterio, type Envio, type Resultado,
} from "@/lib/correcoes";
import { pontos } from "@/lib/formato";
import { encerrarParadas } from "@/lib/motor/corrigir";
import { maisRecente, situacaoRefazer, tentativaAnterior } from "@/lib/refazer";
import { exigirPerfil } from "@/lib/sessao";
import { Contestar } from "./contestar";
import { Acompanhar, DescartarRascunho } from "./navegador";

export const metadata: Metadata = { title: "Correção" };

const ETAPAS = [
  ["recebida", "Resposta recebida"],
  ["legislacao", "Consultando a legislação"],
  ["correcao", "Comparando com o espelho"],
  ["conferencia", "Conferindo a nota"],
];

const ERROS: Record<string, string> = {
  peca_inadequada: "Peça inadequada", enderecamento: "Endereçamento", legitimidade: "Legitimidade",
  cabimento: "Cabimento", tese_ausente: "Tese ausente", tese_incorreta: "Tese incorreta",
  fundamento_ausente: "Fundamento ausente", fundamento_incorreto: "Fundamento incorreto",
  pedido_incompleto: "Pedido incompleto", fechamento: "Fechamento", resposta_incompleta: "Resposta incompleta",
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function Correcao({ params }: PageProps<"/correcao/[id]">) {
  const perfil = await exigirPerfil();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  await encerrarParadas();
  const envio = await buscarEnvio(id, perfil.id);
  if (!envio) notFound();
  const pronta = envio.status === "corrigida" || envio.status === "aguardando_revisao";
  const resultado = pronta ? await buscarResultado(envio) : null;
  return (
    <div className="min-h-dvh">
      <header className="border-b border-linha px-4 py-2 md:px-6">
        <div className="mx-auto flex max-w-[1200px] items-center gap-4">
          <Link href="/" aria-label="Voltar para o início"
            className="flex size-10 shrink-0 items-center justify-center rounded-md border border-linha hover:bg-quente">
            <Icone nome="arrow_back" className="size-5" />
          </Link>
          <p className="text-titulo-p">{envio.titulo}</p>
        </div>
      </header>
      {resultado ? (
        <>
          <DescartarRascunho usuario={perfil.id} questao={envio.questaoId} texto={envio.texto} />
          <TelaResultado envio={envio} r={resultado} usuario={perfil.id} />
        </>
      ) : envio.status === "recebida" || envio.status === "processando" ? (
        <Corrigindo envio={envio} />
      ) : (
        <SemNota envio={envio} />
      )}
    </div>
  );
}

function Estreita({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex max-w-[560px] flex-col gap-8 px-4 py-12 md:py-20">
      <div className="flex flex-col gap-2">
        <h1 className="text-titulo-g text-balance">{titulo}</h1>
        <p className="text-pretty text-cinza">{texto}</p>
      </div>
      {children}
    </main>
  );
}

function Corrigindo({ envio }: { envio: Envio }) {
  // "recebida" já terminou assim que a página abre.
  const atual = Math.max(1, ETAPAS.findIndex(([e]) => e === envio.etapa));
  return (
    <Estreita titulo={`Corrigindo sua ${envio.peca ? "peça" : "resposta"}`}
      texto="Isso pode levar mais de um minuto. Você pode sair desta página, o resultado ficará no Início.">
      <ol className="divide-y divide-linha border-y border-linha">
        {ETAPAS.map(([chave, nome], i) => (
          <li key={chave} aria-current={i === atual ? "step" : undefined}
            className={`flex items-center gap-3 py-4 ${i > atual ? "text-cinza" : i === atual ? "font-semibold" : ""}`}>
            <span className={`flex size-6 shrink-0 items-center justify-center rounded-[9999px] border ${
              i < atual ? "border-grafite bg-grafite text-branco" : i === atual ? "border-caneta text-caneta" : "border-linha"}`}>
              {i < atual && <Icone nome="check" className="size-4" />}
              {i === atual && <Icone nome="schedule" className="size-4" />}
            </span>
            <span className="flex-1">{nome}</span>
            <span className="text-apoio font-normal text-cinza">
              {i < atual ? "Concluída" : i === atual ? "Em andamento" : "Pendente"}
            </span>
          </li>
        ))}
      </ol>
      <Acompanhar />
      <Link href="/" className="botao botao-secundario self-start">Voltar ao início</Link>
    </Estreita>
  );
}

function SemNota({ envio }: { envio: Envio }) {
  const curta = envio.status === "insuficiente";
  return (
    <Estreita titulo={curta ? "Resposta muito curta" : "Não conseguimos corrigir"}
      texto={curta
        ? "Escreva pelo menos algumas frases, com a tese e o fundamento, para receber uma correção."
        : "Houve uma falha do nosso lado. Seu texto está salvo e você pode enviar de novo."}>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href={`/escrever/${envio.questaoId}`} className="botao botao-principal">
          {curta ? "Continuar escrevendo" : "Voltar e enviar de novo"}
        </Link>
        <Link href="/" className="botao botao-secundario">Voltar ao início</Link>
      </div>
      <section aria-labelledby="texto" className="flex flex-col gap-2 border-t border-linha pt-6">
        <h2 id="texto" className="text-titulo-p">Seu texto</h2>
        <p className="font-serif text-leitura wrap-anywhere whitespace-pre-wrap">{envio.texto}</p>
      </section>
    </Estreita>
  );
}

/** Antes e depois, quando a questão já tinha uma tentativa corrigida. */
async function comparar(r: Resultado, anterior: { id: string; nota: number | null }) {
  const antes = await pontosPorCriterio(anterior.id);
  const numeros = (mudou: (diferenca: number) => boolean) =>
    r.criterios.flatMap((c, i) => (antes.has(c.id) && mudou(c.pontos - antes.get(c.id)!) ? [i + 1] : []));
  return {
    id: anterior.id, nota: anterior.nota!, melhores: numeros((d) => d > 0.001), piores: numeros((d) => d < -0.001),
  };
}

const enumerar = (n: number[]) =>
  `${n.length > 1 ? "nos critérios" : "no critério"} ${new Intl.ListFormat("pt-BR").format(n.map(String))}`;

async function TelaResultado({ envio, r, usuario }: { envio: Envio; r: Resultado; usuario: string }) {
  const tentativas = await listarTentativas(usuario, envio.questaoId);
  const atual = tentativas.find((t) => t.id === envio.id);
  const refazer = atual ? situacaoRefazer(atual, tentativas, new Date()) : "nao";
  const anterior = atual && !r.provisoria ? tentativaAnterior(atual, tentativas) : null;
  const antes = anterior && (await comparar(r, anterior));
  const nome = envio.peca ? "peça" : "questão";
  const zerada = r.nota === 0 && r.criterios.some((c) => c.pontos > 0);
  const primeiraFalha = r.criterios.findIndex((c) => c.pontos < c.maximo);
  return (
    <main className="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 py-8 md:px-6 md:py-12">
      <section className="flex flex-col gap-5">
        <h1 className="text-titulo-m">
          Resultado da correção{envio.peca && r.pecaEsperada && `: ${r.pecaEsperada.replace(/^petição inicial (de|da) /i, "")}`}
        </h1>
        <p className="flex items-baseline gap-3 tabular-nums">
          <strong className="text-[56px] leading-none font-semibold md:text-[72px]">{pontos(r.nota)}</strong>
          <span className="text-titulo-m text-cinza">de {pontos(r.notaMaxima)}</span>
        </p>
        {r.provisoria && (
          <p className="max-w-[65ch] rounded-md bg-veu px-4 py-3">
            <strong className="font-semibold">Nota provisória.</strong> Esta correção precisa ser conferida por uma pessoa e a nota pode mudar.
          </p>
        )}
        {antes && (
          <div className="flex max-w-[65ch] flex-col gap-1 rounded-md bg-quente px-4 py-3 tabular-nums">
            <p>
              <strong className="font-semibold">Antes {pontos(antes.nota)}, agora {pontos(r.nota)}.</strong>{" "}
              <Link href={`/correcao/${antes.id}`} className="elo">Ver tentativa anterior</Link>
            </p>
            {antes.melhores.length > 0 && <p>Você melhorou {enumerar(antes.melhores)}.</p>}
            {antes.piores.length > 0 && <p>Você perdeu pontos que tinha {enumerar(antes.piores)}.</p>}
            {!antes.melhores.length && !antes.piores.length && <p>Os pontos por critério ficaram iguais.</p>}
          </div>
        )}
        {!r.provisoria && r.revisao && (
          <div className="flex max-w-[65ch] flex-col gap-1 rounded-md bg-quente px-4 py-3">
            <p>
              <strong className="font-semibold">Revisada por uma pessoa.</strong>{" "}
              {r.nota === r.notaIa ? "A nota foi mantida." : `A nota da IA era ${pontos(r.notaIa)}.`}
            </p>
            {r.revisao.comentario && <p className="wrap-anywhere whitespace-pre-wrap">{r.revisao.comentario}</p>}
          </div>
        )}
        {zerada && (
          <p className="max-w-[65ch] text-pretty">{r.provisoria ? "A IA entendeu que a peça escolhida não é a que o caso pede, o que zera a nota." : "A peça escolhida não é a que o caso pede, o que zera a nota."}{" "}
             Os pontos por critério servem só de orientação.</p>
        )}
        <p className="max-w-[65ch] text-pretty">{r.resumo}</p>
        {r.recomendacao && (
          <p className="max-w-[65ch] text-pretty"><strong className="font-semibold">O que treinar agora:</strong> {r.recomendacao}</p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          {r.proxima && <Link href={`/escrever/${r.proxima}`} className="botao botao-principal">Ir para o próximo treino</Link>}
          {refazer === "disponivel" && (
            <Link href={`/escrever/${envio.questaoId}`} className="botao botao-secundario">Refazer {nome}</Link>
          )}
          {refazer === "refeita" && (
            <Link href={`/correcao/${maisRecente(tentativas)!.id}`} className="botao botao-secundario">Ver tentativa mais recente</Link>
          )}
          <a href="#espelho" className="botao botao-secundario">Ver espelho</a>
        </div>
        {refazer === "amanha" && (
          <p className="max-w-[65ch] text-apoio text-pretty text-cinza">
            Você poderá refazer esta {nome} amanhã. O intervalo ajuda a treinar o raciocínio, e não a memória do espelho.
          </p>
        )}
      </section>

      <details className="border-y border-linha">
        <summary className="cursor-pointer py-4 text-titulo-p hover:bg-quente">Ver a pergunta</summary>
        <div className="mb-6 rounded-md bg-quente p-4 md:p-6">
          <div className="flex max-w-[65ch] flex-col gap-4 font-serif text-leitura"><Enunciado texto={r.enunciado} /></div>
        </div>
      </details>

      <div className="grid gap-10 lg:grid-cols-[3fr_2fr] lg:gap-12">
        <section aria-labelledby="criterios" className="flex min-w-0 flex-col gap-4">
          <h2 id="criterios" className="text-titulo-m">Critérios do espelho</h2>
          <ol className="divide-y divide-linha border-y border-linha">
            {r.criterios.map((c, i) => {
              const situacao = c.pontos >= c.maximo ? "Atendido" : c.pontos > 0 ? "Parcial" : "Não atendido";
              return (
                <li key={c.id}>
                  <details open={i === primeiraFalha} className="group">
                    <summary className="flex cursor-pointer items-start gap-3 py-4 hover:bg-quente">
                      <span className="w-6 shrink-0 text-cinza tabular-nums">{i + 1}</span>
                      <span className="line-clamp-2 min-w-0 flex-1 text-pretty group-open:line-clamp-none">{c.descricao.replace(/^\d+(\.\d+)*\.?\s+/, "")}</span>
                      <span className="flex shrink-0 flex-col items-end gap-1 tabular-nums">
                        <span>{pontos(c.pontos)} de {pontos(c.maximo)}</span>
                        <span className={`text-rotulo-p ${situacao === "Atendido" ? "text-cinza" : "text-profundo"}`}>{situacao}</span>
                      </span>
                    </summary>
                    <div className="flex flex-col gap-4 pb-6 pl-9">
                      {c.evidencia && (
                        <div className="flex flex-col gap-1">
                          <h3 className="text-rotulo">Trecho da sua resposta</h3>
                          <blockquote className="border-l-2 border-caneta pl-3 font-serif wrap-anywhere">{c.evidencia}</blockquote>
                        </div>
                      )}
                      <div className="flex flex-col gap-1">
                        <h3 className="text-rotulo">{situacao === "Atendido" ? "Comentário" : "O que faltou"}</h3>
                        <p className="text-pretty">{c.justificativa}</p>
                      </div>
                      {c.tipoErro && (
                        <span className="self-start rounded-sm bg-veu px-2 py-1 text-rotulo-p">{ERROS[c.tipoErro] ?? c.tipoErro}</span>
                      )}
                    </div>
                  </details>
                </li>
              );
            })}
          </ol>
        </section>

        <section aria-labelledby="resposta" className="flex min-w-0 flex-col gap-4">
          <h2 id="resposta" className="text-titulo-m">Sua resposta</h2>
          <Resposta texto={envio.texto} evidencias={r.criterios.map((c) => c.evidencia)} />
        </section>
      </div>

      <section id="espelho" aria-labelledby="titulo-espelho" className="flex flex-col gap-4">
        <h2 id="titulo-espelho" className="text-titulo-m">Espelho</h2>
        <div className="max-w-[75ch] border-l-2 border-linha pl-4 font-serif whitespace-pre-wrap">{r.espelho}</div>
      </section>

      {r.fontes.length > 0 && (
        <section aria-labelledby="fontes" className="flex flex-col gap-4">
          <h2 id="fontes" className="text-titulo-m">Legislação consultada</h2>
          <ul className="divide-y divide-linha border-y border-linha">
            {r.fontes.map((f) => (
              <li key={f.id}>
                <details>
                  <summary className="cursor-pointer py-3 hover:bg-quente">{f.norma}, {f.dispositivo}</summary>
                  <div className="flex max-w-[75ch] flex-col gap-2 pb-4">
                    <p className="font-serif whitespace-pre-wrap">{f.texto}</p>
                    <a href={f.url} target="_blank" rel="noreferrer" className="elo text-apoio">Abrir na fonte oficial</a>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!r.provisoria && !r.contestada && <Contestar envio={envio.id} />}

      <p className="border-t border-linha pt-6 text-apoio text-cinza">
        Correção gerada por IA para treino. Não substitui a correção oficial.
      </p>
    </main>
  );
}
