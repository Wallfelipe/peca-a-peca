export function env(nome: string): string {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Preencha ${nome} no arquivo .env`);
  return valor;
}

// httpOnly: o navegador nunca lê a sessão por JavaScript.
export const opcoesCookie = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};
