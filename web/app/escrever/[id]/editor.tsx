"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icone } from "@/componentes/icone";
import { pontos, unidade } from "@/lib/formato";
import { descartarRascunho, lerRascunho, salvarRascunho } from "@/lib/rascunho";
import { enviar as enviarResposta } from "./acoes";

// Média aproximada de letra manuscrita por linha da folha de prova.
const LETRAS_POR_LINHA = 75;
const LIMITE_CARACTERES = 30_000;
const LINHAS_VISIVEIS = 18;

type Props = {
  usuario: string;
  jaCorrigida: string | null;
  questao: {
    id: number; nome: string; exame: number; valor: number;
    limiteLinhas: number | null; enunciado: string;
  };
};

const estimarLinhas = (texto: string) =>
  texto.trim()
    ? texto.trimEnd().split("\n").reduce((n, p) => n + Math.max(1, Math.ceil(p.length / LETRAS_POR_LINHA)), 0)
    : 0;

const relogio = (s: number) =>
  [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":");

function haQuanto(ms: number) {
  const s = Math.floor(ms / 1000);
  if (s < 5) return "Salvo agora";
  if (s < 60) return `Salvo há ${s} segundos`;
  const min = Math.floor(s / 60);
  if (min < 60) return `Salvo há ${min} ${min === 1 ? "minuto" : "minutos"}`;
  return "Rascunho salvo";
}

function Enunciado({ texto }: { texto: string }) {
  const paragrafos = texto.split("\n");
  const inicio = paragrafos.findIndex((p) => /^A\)/.test(p));
  const corpo = inicio < 0 ? paragrafos : paragrafos.slice(0, inicio);
  const itens = inicio < 0 ? [] : paragrafos.slice(inicio);
  return (
    <>
      {corpo.map((p, i) => <p key={i} className="text-pretty">{p}</p>)}
      {itens.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-linha pt-2">
          {itens.map((p, i) => {
            const letra = p.match(/^[A-Z]\)/)?.[0];
            return (
              <p key={i} className="text-pretty">
                {letra && <strong className="font-semibold">{letra}</strong>}{p.slice(letra?.length ?? 0)}
              </p>
            );
          })}
        </div>
      )}
    </>
  );
}

export function Editor({ usuario, jaCorrigida, questao }: Props) {
  const titulo = `${questao.nome}, ${questao.exame}º Exame`;
  const [texto, setTexto] = useState("");
  const [segundos, setSegundos] = useState(0);
  const [pronto, setPronto] = useState(false);
  const [salvoEm, setSalvoEm] = useState<number | null>(null);
  const [erroSalvar, setErroSalvar] = useState(false);
  const [agora, setAgora] = useState(0);
  const [verTempo, setVerTempo] = useState(true);
  const [letraGrande, setLetraGrande] = useState(false);
  const [numeradas, setNumeradas] = useState(LINHAS_VISIVEIS);
  const [aviso, setAviso] = useState("");
  const folha = useRef<HTMLDivElement>(null);
  // Uma chave por texto: repetir o envio após queda de rede não duplica a correção.
  const chave = useRef<string | null>(null);
  const [enviando, iniciarEnvio] = useTransition();
  const router = useRouter();

  useEffect(() => {
    // Refazer começa em branco, mesmo se o texto antigo ainda estiver neste navegador.
    if (jaCorrigida) descartarRascunho(usuario, questao.id, jaCorrigida);
    const r = lerRascunho(usuario, questao.id);
    if (r) {
      setTexto(r.texto);
      setSegundos(r.segundos);
      setSalvoEm(r.salvoEm);
    }
    setAgora(Date.now());
    setPronto(true);
  }, [usuario, questao.id, jaCorrigida]);

  useEffect(() => {
    const id = setInterval(() => {
      setSegundos((s) => s + 1);
      setAgora(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // A margem numera as linhas que o texto ocupa nesta largura de tela.
  useEffect(() => {
    const el = folha.current;
    if (!el) return;
    const medir = () => {
      const altura = parseFloat(getComputedStyle(el).lineHeight);
      const usadas = Math.round(parseFloat(getComputedStyle(el, "::after").height) / altura);
      setNumeradas(Math.max(LINHAS_VISIVEIS, usadas || 0));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [texto]);

  // Salva a cada tecla: sair da página nunca pode custar texto.
  function escrever(novo: string) {
    const momento = Date.now();
    setTexto(novo);
    setAviso("");
    chave.current = null;
    const ok = salvarRascunho(usuario, {
      questao: questao.id, titulo, texto: novo, segundos, salvoEm: momento,
    });
    setErroSalvar(!ok);
    if (ok) {
      setSalvoEm(momento);
      setAgora(momento);
    }
  }

  function enviar() {
    if (!texto.trim()) return setAviso("Escreva sua resposta antes de enviar.");
    setAviso("");
    iniciarEnvio(async () => {
      chave.current ??= crypto.randomUUID();
      try {
        const envio = await enviarResposta(questao.id, texto, chave.current, segundos);
        if ("erro" in envio) setAviso(envio.erro);
        else {
          salvarRascunho(usuario, { questao: questao.id, titulo, texto, segundos, salvoEm: Date.now(), enviado: true });
          router.push(`/correcao/${envio.id}`);
        }
      } catch {
        setAviso("Sem conexão. Seu rascunho está salvo, tente enviar de novo.");
      }
    });
  }

  const linhas = estimarLinhas(texto);
  const limite = questao.limiteLinhas;
  const perto = limite !== null && linhas >= limite * 0.9;
  const salvo = erroSalvar
    ? "Não foi possível salvar. Copie seu texto."
    : salvoEm === null ? "" : haQuanto(Math.max(0, agora - salvoEm));
  const valor = `${pontos(questao.valor)} ${unidade(questao.valor)}`;

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <header className="sticky top-0 z-10 border-b border-linha bg-branco px-4 py-2 md:px-6 lg:static">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-2 md:gap-4">
          <div className="flex min-w-0 items-center gap-2 md:gap-4">
            <Link href="/" aria-label="Voltar para o início"
              className="flex size-10 shrink-0 items-center justify-center rounded-md border border-linha hover:bg-quente">
              <Icone nome="arrow_back" className="size-5" />
            </Link>
            <div className="flex min-w-0 flex-col md:flex-row md:items-baseline md:gap-4">
              <h1 className="text-titulo-p">{questao.exame}º Exame, {questao.nome}</h1>
              <p className="text-apoio text-cinza tabular-nums">
                {valor}<span className="md:hidden">{salvo && ` · ${salvo}`}</span>
              </p>
            </div>
          </div>
          <div className="hidden shrink-0 items-center gap-6 md:flex">
            <div className="flex items-center gap-2">
              {verTempo && <span className="text-rotulo tabular-nums">{relogio(segundos)}</span>}
              <button onClick={() => setVerTempo(!verTempo)} className="elo min-h-10 text-rotulo-p">
                {verTempo ? "Ocultar tempo" : "Mostrar tempo"}
              </button>
            </div>
            {salvo && <span className="text-apoio text-cinza tabular-nums">{salvo}</span>}
          </div>
          <button onClick={() => setVerTempo(!verTempo)} aria-label={verTempo ? "Ocultar tempo" : "Mostrar tempo"}
            className="botao-pequeno shrink-0 bg-quente text-rotulo tabular-nums md:hidden">
            {verTempo ? relogio(segundos) : "Tempo"}
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col border-linha lg:grid lg:min-h-0 lg:grid-cols-12 lg:grid-rows-1 lg:border-x">
        <section aria-labelledby="enunciado" tabIndex={0}
          className="flex flex-col gap-4 border-b border-linha bg-quente px-4 py-6 md:px-6 lg:col-span-5 lg:gap-6 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:p-8">
          <div className="flex items-center justify-between gap-4 border-b border-linha pb-2 lg:pb-4">
            <h2 id="enunciado" className="text-titulo-m">Enunciado</h2>
            <button onClick={() => setLetraGrande(!letraGrande)} className="botao-pequeno bg-branco text-rotulo-p">
              {letraGrande ? "Diminuir letra" : "Aumentar letra"}
            </button>
          </div>
          <div className={`flex max-w-[65ch] flex-col gap-4 font-serif ${letraGrande ? "text-leitura-g" : "text-leitura"}`}>
            <Enunciado texto={questao.enunciado} />
          </div>
        </section>

        <section aria-label="Folha de resposta" className="flex flex-1 lg:col-span-7 lg:overflow-y-auto">
          <div className="flex min-h-full flex-1 self-start">
            <div aria-hidden className="w-10 shrink-0 border-r border-caneta py-4 pr-1 text-right text-leitura text-cinza tabular-nums select-none lg:w-[52px] lg:py-8 lg:pr-2">
              {Array.from({ length: numeradas }, (_, i) => <div key={i}>{String(i + 1).padStart(2, "0")}</div>)}
            </div>
            <div className="flex min-w-0 flex-1 p-4 lg:p-8">
              <div ref={folha} data-texto={texto} className="folha min-w-0 flex-1 font-serif text-leitura">
                <textarea aria-label={`Sua resposta para ${titulo}`} value={texto} disabled={!pronto} readOnly={enviando}
                  maxLength={LIMITE_CARACTERES} onChange={(e) => escrever(e.target.value)}
                  placeholder="Escreva sua resposta aqui"
                  className="block h-full w-full resize-none overflow-hidden caret-caneta outline-none placeholder:text-cinza" />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="sticky bottom-0 z-10 border-t border-linha bg-branco px-4 py-3 md:px-6 md:py-4 lg:static">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-x-6">
          <div className="flex items-center justify-between gap-4 md:justify-start">
            <span className="text-rotulo-p tabular-nums md:text-rotulo">
              Cerca de {linhas}{limite !== null && ` de ${limite}`} linhas{perto && ", perto do limite"}
            </span>
            {limite !== null && (
              <div role="progressbar" aria-label="Linhas usadas" aria-valuemin={0} aria-valuemax={limite} aria-valuenow={Math.min(linhas, limite)}
                className="h-2 w-[120px] shrink-0 overflow-hidden rounded-[9999px] border border-linha bg-quente lg:w-[160px]">
                <div className="h-full bg-caneta" style={{ width: `${Math.min(100, (linhas / limite) * 100)}%` }} />
              </div>
            )}
            <span className="hidden text-apoio text-cinza lg:block">Estimativa para letra manuscrita</span>
          </div>
          <button onClick={enviar} disabled={enviando} className="botao botao-principal md:px-8">
            {enviando ? "Enviando" : "Enviar para correção"}
          </button>
          <p role="status" className="text-apoio empty:hidden md:w-full md:text-right">{aviso}</p>
        </div>
      </footer>
    </div>
  );
}
