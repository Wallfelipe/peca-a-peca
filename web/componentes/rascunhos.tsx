"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listarRascunhos, type Rascunho } from "@/lib/rascunho";

export function Rascunhos({ usuario }: { usuario: string }) {
  const [lista, definir] = useState<Rascunho[]>([]);
  useEffect(() => definir(listarRascunhos(usuario)), [usuario]);
  if (!lista.length) return null;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-titulo-m">Continuar rascunho</h2>
      <ul className="divide-y divide-linha border-y border-linha">
        {lista.map((r) => (
          <li key={r.questao} className="flex items-center justify-between gap-4 py-4">
            <span>
              {r.titulo}
              <span className="block text-apoio text-cinza">
                Salvo em {new Date(r.salvoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
              </span>
            </span>
            <Link href={`/escrever/${r.questao}`} className="botao botao-secundario">Continuar</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
