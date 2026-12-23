"use client";

import { useActionState, useState } from "react";
import { enviarSemLimpar } from "@/lib/enviar-formulario";
import { pontos } from "@/lib/formato";
import type { Revisao } from "@/lib/revisoes";
import { resolver } from "./acoes";

export function Decisao({ r }: { r: Pick<Revisao, "id" | "criterios" | "notaAtual" | "notaMaxima" | "contestacao"> }) {
  const [estado, acao, enviando] = useActionState(resolver, null);
  const [valores, setValores] = useState(() => Object.fromEntries(r.criterios.map((c) => [c.id, c.pontos])));
  const [comentario, setComentario] = useState("");
  const total = r.criterios.reduce((t, c) => t + Math.round(valores[c.id] * 100), 0) / 100;
  const ajustou = r.criterios.some((c) => valores[c.id] !== c.pontos);
  // Peça errada: a nota é zero e a soma dos critérios não. Dá para manter ou aceitar a soma.
  const difere = ajustou || total !== r.notaAtual;
  return (
    <form onSubmit={enviarSemLimpar(acao)} className="flex flex-col gap-6">
      <input type="hidden" name="revisao" value={r.id} />
      <section aria-labelledby="criterios" className="flex flex-col gap-4">
        <h3 id="criterios" className="text-titulo-p">Critérios</h3>
        <ol className="divide-y divide-linha border-y border-linha">
          {r.criterios.map((c, i) => (
            <li key={c.id} className="flex flex-col gap-3 py-4 md:flex-row md:gap-6">
              <div className="flex min-w-0 flex-1 gap-3">
                <span className="w-6 shrink-0 text-cinza tabular-nums">{i + 1}</span>
                <div className="flex min-w-0 flex-col gap-2">
                  <p id={`nome-${c.id}`} className="text-pretty">{c.descricao.replace(/^\d+(\.\d+)*\.?\s+/, "")}</p>
                  {c.evidencia ? (
                    <blockquote className="border-l-2 border-caneta pl-3 font-serif wrap-anywhere">{c.evidencia}</blockquote>
                  ) : c.pontosIa > 0 && (
                    <p className="self-start rounded-sm bg-veu px-2 py-1 text-rotulo-p">A IA pontuou sem um trecho que exista na resposta</p>
                  )}
                  <p className="text-apoio text-pretty text-cinza">{c.justificativa}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-4 pl-9 md:items-start md:pl-0">
                <span className="w-24 text-apoio text-cinza tabular-nums md:pt-3 md:text-right">IA: {pontos(c.pontosIa)}</span>
                <select name={`criterio-${c.id}`} aria-labelledby={`nome-${c.id}`} value={valores[c.id]}
                  onChange={(e) => setValores({ ...valores, [c.id]: Number(e.target.value) })}
                  className={`campo w-28 tabular-nums ${valores[c.id] !== c.pontos ? "border-caneta" : ""}`}>
                  {c.valores.map((v) => <option key={v} value={v}>{pontos(v)}</option>)}
                </select>
              </div>
            </li>
          ))}
        </ol>
        <p className="flex items-baseline justify-end gap-2 tabular-nums" aria-live="polite">
          <span className="text-cinza">{ajustou ? `De ${pontos(r.notaAtual)} para` : difere ? `Nota ${pontos(r.notaAtual)}. Soma dos critérios:` : "Nota"}</span>
          <strong className="text-titulo-g">{pontos(total)}</strong>
          <span className="text-cinza">de {pontos(r.notaMaxima)}</span>
        </p>
      </section>
      <label className="flex flex-col gap-2">
        <span className="text-rotulo">Comentário para quem respondeu</span>
        <textarea name="comentario" rows={4} maxLength={2000} value={comentario}
          onChange={(e) => setComentario(e.target.value)} className="campo py-3" />
        <span className="text-apoio text-cinza">
          {r.contestacao ? "Obrigatório: responda à contestação." : "Obrigatório quando a nota muda."}
        </span>
      </label>
      <p role="alert" className="text-profundo empty:hidden">{estado?.erro}</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button name="decisao" value="mantida" disabled={enviando || ajustou} className="botao botao-secundario">Manter nota</button>
        <button name="decisao" value="alterada" disabled={enviando || !difere} className="botao botao-principal">Salvar nota ajustada</button>
      </div>
    </form>
  );
}
