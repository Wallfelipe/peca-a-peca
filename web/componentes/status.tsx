import { Icone } from "./icone";

const TEXTOS: Record<string, string> = {
  recebida: "Corrigindo",
  processando: "Corrigindo",
  aguardando_revisao: "Aguardando revisão",
  insuficiente: "Resposta muito curta",
  falhou: "Não corrigida",
};

export function Status({ status }: { status: string }) {
  if (status === "corrigida")
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-linha bg-quente px-2 py-1 text-rotulo-p">
        <span className="flex size-4 items-center justify-center rounded-[9999px] bg-grafite text-branco">
          <Icone nome="check" className="size-3" />
        </span>
        Corrigida
      </span>
    );
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-veu px-2 py-1 text-rotulo-p">
      {status === "falhou" || status === "insuficiente"
        ? <span aria-hidden className="w-4 text-center font-bold text-profundo">!</span>
        : <Icone nome="schedule" className="size-4 text-profundo" />}
      {TEXTOS[status] ?? status}
    </span>
  );
}
