"use client";

import { useActionState } from "react";
import { enviarSemLimpar } from "@/lib/enviar-formulario";
import { contestar } from "./acoes";

export function Contestar({ envio }: { envio: string }) {
  const [estado, acao, enviando] = useActionState(contestar.bind(null, envio), null);
  return (
    <details id="contestar" className="border-y border-linha">
      <summary className="cursor-pointer py-4 font-semibold hover:bg-quente">Discorda da nota? Contestar correção</summary>
      <form onSubmit={enviarSemLimpar(acao)} className="flex max-w-[65ch] flex-col gap-4 pb-6">
        <label className="flex flex-col gap-2">
          <span className="text-rotulo">O que está errado?</span>
          <textarea name="motivo" rows={4} required minLength={10} maxLength={2000}
            placeholder="Diga qual critério e onde está o trecho na sua resposta" className="campo py-3" />
        </label>
        <p className="text-apoio text-cinza">
          Uma pessoa vai conferir. A nota pode subir ou descer, e você só pode contestar uma vez.
        </p>
        <p role="alert" className="text-profundo empty:hidden">{estado?.erro}</p>
        <button disabled={enviando} className="botao botao-secundario self-start">
          {enviando ? "Enviando" : "Enviar contestação"}
        </button>
      </form>
    </details>
  );
}
