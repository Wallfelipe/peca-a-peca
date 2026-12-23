"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { href: "/", nome: "Início" },
  { href: "/provas", nome: "Provas" },
  { href: "/progresso", nome: "Progresso" },
];
// Monitoramento entra aqui quando existir.
const SO_REVISOR = [{ href: "/revisao", nome: "Revisão" }];

export function Menu({ revisor }: { revisor: boolean }) {
  const atual = usePathname();
  return (
    <nav aria-label="Menu principal" className="flex gap-5 sm:gap-8">
      {[...ITENS, ...(revisor ? SO_REVISOR : [])].map(({ href, nome }) => (
        <Link key={href} href={href} aria-current={atual === href ? "page" : undefined}
          className="-mb-px flex min-h-11 items-center border-b-2 border-transparent text-rotulo text-cinza transition-colors hover:text-grafite aria-[current=page]:border-caneta aria-[current=page]:text-grafite md:min-h-[68px]">
          {nome}
        </Link>
      ))}
    </nav>
  );
}
