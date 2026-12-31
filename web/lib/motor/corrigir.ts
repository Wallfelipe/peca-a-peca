import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { STATUS_VISIVEIS } from "../questoes";
import { banco } from "../supabase";
import { buscarFundamentos } from "./busca";
import { gerarEstruturado, MODELO, type Consumo } from "./ia";
import { chaveCriterio, conferirFormato, consolidar, esquema, type Criterio, type Saida } from "./validar";

export const VERSAO_PROMPT = "corretor-v1";
const MINIMO_CARACTERES = 80;

type Etapa = "legislacao" | "correcao" | "conferencia";

type Questao = {
  id: number; tipo: "peca" | "questao"; enunciado: string; texto_espelho: string;
  peca_esperada: string | null; valor_maximo: number; status_validacao: string; temas: string[];
  criterios: { id: number; ordem: number; item: string | null; descricao: string;
    valores_permitidos: number[]; valor_maximo: number }[];
};

function ok<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(`Banco: ${error.message}`);
  return data as NonNullable<T>;
}

/** Instruções de um lado, dados do outro: nada escrito na resposta vira instrução. */
async function montarPrompt(valores: Record<string, string>) {
  const modelo = await readFile(path.join(process.cwd(), "prompts", `${VERSAO_PROMPT}.md`), "utf8");
  const corte = modelo.indexOf("<questao>");
  if (corte < 0) throw new Error("Prompt sem o bloco <questao>");
  return {
    instrucoes: modelo.slice(0, corte).trim(),
    dados: modelo.slice(corte).replace(/\{\{(\w+)\}\}/g, (_, nome) => {
      if (!(nome in valores)) throw new Error(`Prompt pede ${nome}`);
      return valores[nome];
    }),
  };
}

/** Próximo treino: mesmo tipo, ainda não respondido e com mais temas em comum. */
async function escolherProxima(questao: Questao, usuario: string | null) {
  if (!usuario) return null;
  const [todas, feitas] = await Promise.all([
    banco().from("questoes").select("id, temas").eq("tipo", questao.tipo)
      .in("status_validacao", STATUS_VISIVEIS).neq("id", questao.id),
    banco().from("submissoes").select("questao_id").eq("usuario_id", usuario).neq("status", "falhou")
      .order("criado_em", { ascending: false }),
  ]);
  const respondidas = ok(feitas).map((f) => f.questao_id as number);
  const candidatas = ok(todas) as { id: number; temas: string[] }[];
  const novas = candidatas.filter((q) => !respondidas.includes(q.id));
  if (!novas.length) {
    // Todas feitas: volta para a que foi respondida há mais tempo.
    return candidatas.sort((a, b) => respondidas.indexOf(b.id) - respondidas.indexOf(a.id))[0]?.id ?? null;
  }
  const comuns = (q: { temas: string[] }) => q.temas.filter((t) => questao.temas.includes(t)).length;
  const melhor = Math.max(...novas.map(comuns));
  const empatadas = novas.filter((q) => comuns(q) === melhor);
  return empatadas[randomInt(empatadas.length)].id;
}

/**
 * Corrige uma submissão do começo ao fim. Nunca lança erro: qualquer falha
 * fica registrada em `execucoes` e a submissão vira `falhou`.
 */
export async function corrigir(submissaoId: string): Promise<void> {
  const db = banco();
  // Só um processo assume a submissão, mesmo se for chamado duas vezes.
  const { data: envio, error } = await db.from("submissoes")
    .update({ status: "processando", etapa: "legislacao", atualizado_em: new Date().toISOString() })
    .eq("id", submissaoId).eq("status", "recebida")
    .select("texto, usuario_id, questao_id").maybeSingle();
  if (error) console.error(`Correção ${submissaoId}: ${error.message}`);
  if (!envio) return;

  const execucao_id = randomUUID();
  const consumo: Consumo = { entrada: 0, saida: 0 };
  let etapa: Etapa | "registro" = "registro";
  const finalizar = (fim: object) => db.from("execucoes").update({
    ...fim, tokens_entrada: consumo.entrada, tokens_saida: consumo.saida,
    finalizado_em: new Date().toISOString(),
  }).eq("workflow", "corrigir").eq("execucao_id", execucao_id);
  const avancar = async (nova: Etapa) => {
    etapa = nova;
    ok(await db.from("submissoes").update({ etapa: nova }).eq("id", submissaoId).select("id"));
  };

  try {
    ok(await db.from("execucoes")
      .insert({ workflow: "corrigir", execucao_id, submissao_id: submissaoId }).select("id"));

    if (envio.texto.trim().length < MINIMO_CARACTERES) {
      ok(await db.from("submissoes").update({ status: "insuficiente" }).eq("id", submissaoId).select("id"));
      await finalizar({ status: "sucesso" });
      return;
    }

    // O espelho vem sempre pelo ID da questão, nunca por semelhança.
    const questao = ok(await db.from("questoes")
      .select("id, tipo, enunciado, texto_espelho, peca_esperada, valor_maximo, status_validacao, temas, " +
        "criterios(id, ordem, item, descricao, valores_permitidos, valor_maximo)")
      .eq("id", envio.questao_id).single()) as unknown as Questao;
    const criterios: Criterio[] = questao.criterios.sort((a, b) => a.ordem - b.ordem).map((c) => ({
      id: c.id, item: c.item, descricao: c.descricao,
      valores: c.valores_permitidos.map(Number), maximo: Number(c.valor_maximo),
    }));
    const peca = questao.tipo === "peca";
    const valorMaximo = Number(questao.valor_maximo);

    await avancar("legislacao");
    const trechos = await buscarFundamentos(criterios.map((c) => c.descricao), consumo);

    await avancar("correcao");
    const prompt = await montarPrompt({
      enunciado: questao.enunciado,
      texto_espelho: peca ? `Peça exigida: ${questao.peca_esperada}\n${questao.texto_espelho}` : questao.texto_espelho,
      criterios_json: JSON.stringify(criterios.map((c) => ({
        campo: chaveCriterio(c.id), item: c.item, descricao: c.descricao, valores_permitidos: c.valores,
      })), null, 1),
      trechos_recuperados: trechos.map((t) => t.content).join("\n\n") || "Nenhum trecho encontrado.",
      // Sem isto, a resposta poderia fechar a própria marcação.
      texto: envio.texto.replace(/<(?=\s*\/?\s*resposta_estudante)/gi, "‹"),
    });
    const pedir = () => gerarEstruturado<Saida>({
      ...prompt, esquema: esquema(criterios, peca), conferir: (s) => conferirFormato(s, criterios, peca),
    }, consumo);
    const [primeira, segunda] = await Promise.all([pedir(), pedir()]);

    await avancar("conferencia");
    const { motivos, ...resultado } = consolidar(primeira, segunda, criterios, envio.texto, valorMaximo);
    const agora = ok(await db.from("questoes").select("status_validacao").eq("id", questao.id).single());
    if (agora.status_validacao !== questao.status_validacao) motivos.push("questao_desatualizada");
    ok(await db.rpc("gravar_correcao", { dados: {
      ...resultado, motivos, submissao_id: submissaoId, nota_maxima: valorMaximo,
      resumo: primeira.resumo, recomendacao: primeira.recomendacao,
      proxima_questao_id: await escolherProxima(questao, envio.usuario_id),
      fontes: trechos.map((t) => ({ id: t.id, similaridade: t.similarity })),
      modelo: MODELO(), versao_prompt: VERSAO_PROMPT,
    } }));
    await finalizar({ status: "sucesso" });
  } catch (erro) {
    const mensagem = (erro instanceof Error ? erro.message : "erro desconhecido").slice(0, 300);
    console.error(`Correção ${submissaoId} falhou em ${etapa}: ${mensagem}`);
    await db.from("submissoes").update({ status: "falhou", atualizado_em: new Date().toISOString() })
      .eq("id", submissaoId).eq("status", "processando");
    await finalizar({ status: "falha", etapa_erro: etapa, mensagem_erro: mensagem });
  }
}

/** Encerra o que ficou parado, por exemplo se o servidor caiu no meio. */
export async function encerrarParadas() {
  const limite = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data } = await banco().from("submissoes")
    .update({ status: "falhou", atualizado_em: new Date().toISOString() })
    .in("status", ["recebida", "processando"]).lt("atualizado_em", limite).select("id");
  if (!data?.length) return;
  await banco().from("execucoes").update({
    status: "falha", etapa_erro: "tempo_esgotado", mensagem_erro: "Sem conclusão em 10 minutos",
    finalizado_em: new Date().toISOString(),
  }).in("submissao_id", data.map((s) => s.id)).eq("status", "em_andamento");
}
