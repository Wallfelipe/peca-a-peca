// Rascunhos ficam só neste navegador, separados por pessoa e questão.
export type Rascunho = {
  questao: number;
  titulo: string;
  texto: string;
  segundos: number;
  salvoEm: number;
  enviado?: boolean;
};

const chave = (usuario: string, questao: number | "") => `rascunho:${usuario}:${questao}`;

export function lerRascunho(usuario: string, questao: number): Rascunho | null {
  try {
    return JSON.parse(localStorage.getItem(chave(usuario, questao)) ?? "null");
  } catch {
    return null;
  }
}

export function salvarRascunho(usuario: string, rascunho: Rascunho): boolean {
  try {
    if (rascunho.texto.trim()) {
      localStorage.setItem(chave(usuario, rascunho.questao), JSON.stringify(rascunho));
    } else {
      localStorage.removeItem(chave(usuario, rascunho.questao));
    }
    return true;
  } catch {
    return false; // armazenamento cheio ou bloqueado
  }
}

/** Apaga o rascunho já corrigido, sem tocar em um texto mais novo. */
export function descartarRascunho(usuario: string, questao: number, enviado: string) {
  try {
    if (lerRascunho(usuario, questao)?.texto === enviado) localStorage.removeItem(chave(usuario, questao));
  } catch {
    // armazenamento bloqueado: não há o que apagar
  }
}

export function listarRascunhos(usuario: string): Rascunho[] {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(chave(usuario, "")))
      .map((k) => lerRascunho(usuario, Number(k.split(":")[2])))
      // Já enviado: fica guardado para o caso de falha, mas não é rascunho.
      .filter((r): r is Rascunho => r !== null && !r.enviado)
      .sort((a, b) => b.salvoEm - a.salvoEm);
  } catch {
    return [];
  }
}
