"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Abas({ itens }: { itens: { href: string; nome: string; pendentes: number }[] }) {
  const atual = usePathname();
  return (
    <nav aria-label="Administração" className="flex flex-wrap gap-2">
      {itens.map(({ href, nome, pendentes }) => (
        <Link key={href} href={href} aria-current={atual.startsWith(href) ? "page" : undefined}
          className="flex min-h-11 items-center gap-2 rounded-md border border-linha px-3 text-rotulo text-cinza hover:bg-quente aria-[current=page]:border-caneta aria-[current=page]:bg-veu aria-[current=page]:text-grafite sm:px-4">
          {nome}
          {pendentes > 0 && <span className="tabular-nums">({pendentes}<span className="sr-only"> pendentes</span>)</span>}
        </Link>
      ))}
    </nav>
  );
}
