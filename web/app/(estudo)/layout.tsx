import Link from "next/link";
import { sair } from "@/app/acesso/acoes";
import { Menu } from "@/componentes/menu";
import { exigirPerfil } from "@/lib/sessao";

export default async function Estudo({ children }: LayoutProps<"/">) {
  const perfil = await exigirPerfil();
  return (
    <>
      <header className="border-b border-linha">
        <div className="mx-auto grid max-w-[1200px] grid-cols-[1fr_auto] items-center px-4 pt-2 md:grid-cols-[auto_1fr_auto] md:gap-x-12 md:px-6 md:pt-0">
          <Link href="/" className="text-titulo-m">Peça a Peça</Link>
          <form action={sair} className="flex min-w-0 items-center gap-3 md:order-last">
            <span className="hidden max-w-48 truncate text-apoio text-cinza sm:block">{perfil.nome}</span>
            <button className="elo min-h-11 text-rotulo">Sair</button>
          </form>
          <div className="col-span-2 md:col-span-1"><Menu revisor={perfil.papel === "revisor"} /></div>
        </div>
      </header>
      <main className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 py-6 md:gap-12 md:px-6 md:py-12">
        {children}
      </main>
    </>
  );
}
