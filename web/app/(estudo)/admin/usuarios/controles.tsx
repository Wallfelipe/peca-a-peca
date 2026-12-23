"use client";

import { useActionState, useState } from "react";
import type { Usuario } from "@/lib/admin";
import type { Papel } from "@/lib/sessao";
import { mudarPapel } from "./acoes";

type Opcao = { papel: Papel; texto: string; aviso?: string };

function opcoes(u: Usuario): Opcao[] {
  const suspender: Opcao = { papel: "pending_approval", texto: "Suspender", aviso: "A pessoa perde o acesso na hora. As respostas ficam guardadas." };
  if (u.papel === "pending_approval") return [{ papel: "user", texto: u.suspenso ? "Liberar de novo" : "Aprovar" }];
  if (u.papel === "admin") return [{ papel: "user", texto: "Remover admin", aviso: "A pessoa deixa de gerenciar e continua treinando." }];
  return [{ papel: "admin", texto: "Tornar admin", aviso: "A pessoa passa a gerenciar usuários, provas e revisões, e pode mudar o seu papel." }, suspender];
}

export function Controles({ usuario }: { usuario: Usuario }) {
  const [estado, acao, salvando] = useActionState(mudarPapel.bind(null, usuario.id), null);
  const [escolha, setEscolha] = useState<Opcao | null>(null);
  // Aprovar é direto. O que tira ou aumenta poder pede confirmação.
  return (
    <form action={(dados) => { setEscolha(null); acao(dados); }} className="flex flex-col gap-2 md:max-w-sm md:items-end">
      {escolha ? (
        <>
          <p className="text-apoio text-pretty md:text-right">{escolha.aviso}</p>
          <div className="flex flex-wrap gap-2">
            <button name="papel" value={escolha.papel} autoFocus className="botao botao-principal">Confirmar</button>
            <button type="button" onClick={() => setEscolha(null)} className="botao botao-secundario">Cancelar</button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          {opcoes(usuario).map((o) => o.aviso ? (
            <button key={o.papel} type="button" disabled={salvando} aria-label={`${o.texto}: ${usuario.nome}`}
              onClick={() => setEscolha(o)} className="botao botao-secundario">{o.texto}</button>
          ) : (
            <button key={o.papel} name="papel" value={o.papel} disabled={salvando} aria-label={`${o.texto}: ${usuario.nome}`}
              className="botao botao-principal">{o.texto}</button>
          ))}
        </div>
      )}
      <p role="alert" className="text-apoio text-profundo empty:hidden">{estado?.erro}</p>
    </form>
  );
}
