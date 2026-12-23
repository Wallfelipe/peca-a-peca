import Link from "next/link";

export default function NaoEncontrada() {
  return (
    <main className="mx-auto max-w-[1200px] px-4 md:px-6 py-16">
      <h1 className="text-titulo-g">Página não encontrada</h1>
      <p className="mt-3 text-cinza">Essa questão não existe ou ainda não foi liberada.</p>
      <Link href="/provas" className="botao botao-principal mt-6">Ver provas</Link>
    </main>
  );
}
