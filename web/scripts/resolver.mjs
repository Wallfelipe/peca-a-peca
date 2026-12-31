// Deixa o Node rodar o motor fora do Next.js: completa as extensões que o Next dispensa.
import { registerHooks } from "node:module";

// O motor não usa a sessão da pessoa, e estes pacotes só carregam dentro do Next.js.
const SEM_SESSAO = "data:text/javascript," + encodeURIComponent(
  'const fora = () => { throw new Error("Sem sessão fora do site"); };' +
  "export { fora as createServerClient, fora as cookies };");

registerHooks({
  resolve(alvo, contexto, proximo) {
    if (contexto.parentURL?.includes("/node_modules/")) return proximo(alvo, contexto);
    if (alvo === "@supabase/ssr" || alvo === "next/headers") return { url: SEM_SESSAO, shortCircuit: true };
    const semExtensao = /^\.{1,2}\//.test(alvo) && !/\.(ts|js|mjs|json)$/.test(alvo);
    return proximo(semExtensao ? `${alvo}.ts` : alvo, contexto);
  },
});
