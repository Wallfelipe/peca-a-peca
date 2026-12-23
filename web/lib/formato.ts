export const pontos = (valor: number) =>
  valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const unidade = (valor: number) => (valor >= 2 ? "pontos" : "ponto");

export function haQuanto(momento: number, agora: number) {
  const min = Math.floor((agora - momento) / 60_000);
  if (min < 1) return "Agora mesmo";
  if (min < 60) return `Há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Há ${h} h`;
  const d = Math.floor(h / 24);
  return `Há ${d} ${d === 1 ? "dia" : "dias"}`;
}
