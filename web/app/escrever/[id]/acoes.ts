"use server";

import { after } from "next/server";
import { corrigir } from "@/lib/motor/corrigir";
import { buscarQuestao } from "@/lib/questoes";
import { exigirPerfil } from "@/lib/sessao";
import { banco } from "@/lib/supabase";

const LIMITE_CARACTERES = 30_000;
const LIMITE_DIARIO = 20; // contém o gasto com a IA
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type Envio = { id: string } | { erro: string };

/** Grava a resposta e corrige depois de responder. A mesma chave nunca gera dois envios. */
export async function enviar(
  questaoId: number, texto: string, chave: string, segundos: number,
): Promise<Envio> {
  const perfil = await exigirPerfil();
  if (typeof texto !== "string" || !texto.trim()) return { erro: "Escreva sua resposta antes de enviar." };
  if (texto.length > LIMITE_CARACTERES) return { erro: "Sua resposta passou de 30.000 caracteres." };
  if (typeof chave !== "string" || !UUID.test(chave) || !Number.isSafeInteger(questaoId))
    return { erro: "Não foi possível enviar. Recarregue a página." };
  if (!process.env.OPENAI_API_KEY) {
    console.error("Preencha OPENAI_API_KEY no arquivo .env");
    return { erro: "A correção ainda não está disponível. Seu rascunho continua salvo neste navegador." };
  }
  if (!(await buscarQuestao(questaoId))) return { erro: "Esta questão não está disponível." };

  const db = banco();
  const minha = () => db.from("submissoes").select("id")
    .eq("chave_idempotencia", chave).eq("usuario_id", perfil.id).maybeSingle();
  const { data: repetida } = await minha();
  if (repetida) return { id: repetida.id };

  const { count, error: erroLimite } = await db.from("submissoes")
    .select("id", { count: "exact", head: true })
    .eq("usuario_id", perfil.id).gte("criado_em", new Date(Date.now() - 86_400_000).toISOString());
  if (erroLimite) return { erro: "Não foi possível enviar agora. Tente de novo." };
  if ((count ?? 0) >= LIMITE_DIARIO)
    return { erro: `Você chegou ao limite de ${LIMITE_DIARIO} correções em 24 horas. Seu rascunho está salvo.` };

  const { data, error } = await db.from("submissoes").insert({
    chave_idempotencia: chave, questao_id: questaoId, usuario_id: perfil.id, texto,
    tempo_segundos: Number.isFinite(segundos) ? Math.min(Math.max(0, Math.floor(segundos)), 864_000) : null,
  }).select("id").single();
  if (error) {
    // Dois cliques ao mesmo tempo: o outro envio ganhou.
    const { data: outra } = error.code === "23505" ? await minha() : { data: null };
    if (outra) return { id: outra.id };
    console.error(`Envio não gravado: ${error.message}`);
    return { erro: "Não foi possível enviar agora. Tente de novo." };
  }
  after(() => corrigir(data.id));
  return { id: data.id };
}
