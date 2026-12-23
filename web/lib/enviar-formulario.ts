import { startTransition, type SubmitEvent } from "react";

/**
 * Envia o formulário sem o React limpar os campos depois. Com `action`, uma
 * falha apagaria o texto e voltaria os seletores ao valor inicial.
 */
export const enviarSemLimpar = (acao: (dados: FormData) => void) => (e: SubmitEvent<HTMLFormElement>) => {
  e.preventDefault();
  const dados = new FormData(e.currentTarget, e.nativeEvent.submitter);
  startTransition(() => acao(dados));
};
