import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ultimaRespostaCorrigida } from "@/lib/correcoes";
import { buscarQuestao } from "@/lib/questoes";
import { exigirPerfil } from "@/lib/sessao";
import { Editor } from "./editor";

export const metadata: Metadata = { title: "Escrever" };

// A correção continua depois da resposta, no mesmo processo.
export const maxDuration = 300;

export default async function Escrever({ params }: PageProps<"/escrever/[id]">) {
  const perfil = await exigirPerfil();
  const id = Number((await params).id);
  const questao = Number.isSafeInteger(id) && id > 0 ? await buscarQuestao(id) : null;
  if (!questao) notFound();
  const jaCorrigida = await ultimaRespostaCorrigida(perfil.id, questao.id);
  return <Editor usuario={perfil.id} jaCorrigida={jaCorrigida} questao={questao} />;
}
