import type { Metadata } from "next";
import Link from "next/link";
import { exigirPerfil } from "@/lib/sessao";

export const metadata: Metadata = { title: "Progresso" };

// Os gráficos entram quando houver correções de verdade para mostrar.
export default async function Progresso() {
  await exigirPerfil();
  return (
    <div>
      <h1 className="text-titulo-g">Seu progresso</h1>
      <p className="mt-3 max-w-[70ch] text-cinza">
        Sua evolução e os erros que se repetem aparecem aqui depois das primeiras correções.
      </p>
      <Link href="/provas" className="botao botao-principal mt-6 w-full sm:w-auto">Escolher questão</Link>
    </div>
  );
}
