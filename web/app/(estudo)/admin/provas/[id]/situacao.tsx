"use client";

import { useActionState } from "react";
import { enviarSemLimpar } from "@/lib/enviar-formulario";
import { salvarSituacao, type EstadoProva } from "./acoes";

const OPCOES = [
  { valor: "pendente", nome: "Pendente", ajuda: "Ninguém conferiu ainda." },
  { valor: "validada", nome: "Validada", ajuda: "Enunciado, espelho e critérios conferem com o PDF." },
  { valor: "desatualizada", nome: "Desatualizada", ajuda: "O direito mudou. Sai do treino." },
];

export function Situacao({ id, situacao, nota }: { id: number; situacao: string; nota: string | null }) {
  const [estado, acao, salvando] = useActionState<EstadoProva, FormData>(salvarSituacao.bind(null, id), {});
  return (
    <form onSubmit={enviarSemLimpar(acao)} className="flex flex-col gap-4 rounded-lg border border-linha p-4 md:p-6">
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 text-titulo-p">Situação</legend>
        {OPCOES.map((o) => (
          <label key={o.valor} className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
            <input type="radio" name="situacao" value={o.valor} defaultChecked={o.valor === situacao} className="mt-1 size-4 shrink-0 accent-caneta" />
            <span className="flex flex-col"><span>{o.nome}</span><span className="text-apoio text-cinza">{o.ajuda}</span></span>
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-2">
        <span className="text-rotulo">Observação</span>
        <textarea name="nota" rows={3} maxLength={2000} defaultValue={nota ?? ""} className="campo py-3" />
        <span className="text-apoio text-cinza">Obrigatória quando a questão está desatualizada.</span>
      </label>
      <p role="alert" className="text-profundo empty:hidden">{estado.erro}</p>
      <div className="flex flex-wrap items-center gap-4">
        <button disabled={salvando} className="botao botao-principal">{salvando ? "Salvando..." : "Salvar situação"}</button>
        <p role="status" className="text-apoio text-cinza">{estado.salvo && !salvando && "Situação salva."}</p>
      </div>
    </form>
  );
}
