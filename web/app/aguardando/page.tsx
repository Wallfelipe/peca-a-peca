import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { sair } from "@/app/acesso/acoes";
import { perfilDaSessao } from "@/lib/sessao";

export const metadata: Metadata = { title: "Aguardando aprovação" };

export default async function Aguardando() {
  const perfil = await perfilDaSessao();
  if (perfil.papel === "admin" || perfil.papel === "user") redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-[600px] flex-col justify-center gap-6 px-4 py-12">
      <p className="text-titulo-m">Peça a Peça</p>
      <div className="flex flex-col gap-3 rounded-lg border border-linha p-6 md:p-8">
        <h1 className="text-titulo-g text-balance">
          {perfil.suspenso ? "Seu acesso está suspenso" : "Sua conta está esperando aprovação"}
        </h1>
        <p className="text-pretty text-cinza">
          {perfil.suspenso
            ? "Suas respostas continuam guardadas. Para voltar a treinar, fale com quem administra a plataforma."
            : `Seu cadastro deu certo, ${perfil.nome}. Assim que a administração liberar a conta, você já pode treinar. Não precisa se cadastrar de novo.`}
        </p>
        <div className="flex flex-col gap-3 pt-3 sm:flex-row">
          {/* Link comum: recarrega a página e confere o papel de novo. */}
          <a href="/aguardando" className="botao botao-principal">Verificar de novo</a>
          <form action={sair} className="flex flex-col"><button className="botao botao-secundario">Sair</button></form>
        </div>
      </div>
    </main>
  );
}
