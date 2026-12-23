import type { Metadata } from "next";
import { Icone } from "@/componentes/icone";
import type { EstadoAcesso } from "./acoes";
import { Formulario } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

const MOTIVOS: Record<string, EstadoAcesso> = {
  perfil: { erro: "Sua conta ainda não tem um perfil. Peça a liberação a quem administra." },
  confirmado: { aviso: "E-mail confirmado. Entre com sua senha. O acesso é liberado depois da aprovação." },
  link: { erro: "Esse link venceu ou já foi usado. Entre com sua senha ou peça outro link.", reenviar: true },
};

const BENEFICIOS = [
  {
    icone: "fact_check",
    titulo: "Correção por critério do espelho",
    texto: "Cada item da sua resposta é comparado ao padrão oficial, mostrando o trecho exato e o fundamento que faltou.",
  },
  {
    icone: "edit_note",
    titulo: "Ambiente de prova sem distrações",
    texto: "Provas anteriores organizadas por exame, folha pautada com estimativa de linhas e cronômetro opcional.",
  },
  {
    icone: "analytics",
    titulo: "Histórico dos seus erros recorrentes",
    texto: "Acompanhe sua evolução e saiba qual critério — cabimento, mérito ou pedido — merece seu próximo treino.",
  },
] as const;

export default async function Acesso({ searchParams }: PageProps<"/acesso">) {
  const { motivo } = await searchParams;
  return (
    // A margem vermelha do caderno: no topo no celular, à direita nas telas maiores.
    <div className="flex min-h-dvh border-t-8 border-caneta sm:border-t-0 sm:border-r-[48px] lg:border-r-[88px] xl:border-r-[120px]">
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-between gap-8 px-4 py-6 sm:px-8 sm:py-8 lg:gap-12 lg:px-10 lg:py-12 xl:px-16">
        <header className="flex flex-col gap-1 border-b border-linha pb-4 sm:flex-row sm:items-center sm:justify-between sm:pb-6">
          <span className="text-titulo-m tracking-tight">Peça a Peça</span>
          <span className="text-rotulo-p text-cinza">2ª fase OAB · Direito Constitucional</span>
        </header>

        <main className="grid items-start gap-8 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-10 xl:gap-x-16">
          <div className="flex flex-col gap-2 lg:col-span-7 lg:gap-4">
            <h1 className="text-titulo-g text-balance">Se prepare para a segunda fase da OAB com ajuda da IA</h1>
            <p className="max-w-[65ch] text-pretty text-cinza">
              Escreva peças e questões como na prova real, receba correção critério por critério em
              minutos e descubra exatamente o que ainda tira seus pontos.
            </p>
          </div>

          <div className="lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1">
            <Formulario inicial={(typeof motivo === "string" && MOTIVOS[motivo]) || {}} />
          </div>

          <section aria-label="Como funciona" className="flex flex-col gap-6 lg:col-span-7 lg:gap-8">
            <ul className="divide-y divide-linha border-y border-linha">
              {BENEFICIOS.map(({ icone, titulo, texto }) => (
                <li key={icone} className="flex items-start gap-4 py-4">
                  <Icone nome={icone} className="mt-1 size-5 text-caneta" />
                  <div className="flex flex-col gap-1">
                    <h2 className="text-rotulo-g">{titulo}</h2>
                    <p className="text-apoio text-pretty text-cinza">{texto}</p>
                  </div>
                </li>
              ))}
            </ul>
            <figure className="flex flex-col gap-2 rounded-lg border border-linha bg-quente p-4 lg:p-6">
              <figcaption className="flex items-center justify-between gap-4">
                <span className="text-rotulo-p text-cinza">Exemplo de correção · Peça, 43º Exame</span>
                <span className="shrink-0 text-rotulo tabular-nums">3,90 de 5,00</span>
              </figcaption>
              <blockquote className="font-serif text-leitura text-pretty">
                “Você escolheu a peça certa e desenvolveu bem a tese principal. Faltaram um fundamento
                de mérito e um pedido.”
              </blockquote>
            </figure>
          </section>
        </main>

        <footer className="flex flex-col gap-1 border-t border-linha pt-4 text-apoio text-cinza sm:flex-row sm:flex-wrap sm:justify-between sm:gap-4 sm:pt-6">
          <p className="text-balance">Ferramenta de estudo independente, sem vínculo com a OAB ou a FGV.</p>
          <p>Correção gerada por IA para treino.</p>
        </footer>
      </div>
    </div>
  );
}
