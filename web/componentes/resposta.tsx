import { marcar } from "@/lib/marcar";

/** Resposta com os trechos citados sublinhados e o número de cada critério. */
export function Resposta({ texto, evidencias }: { texto: string; evidencias: (string | null)[] }) {
  const partes = marcar(texto, evidencias.map((trecho, i) => ({ numero: i + 1, trecho })));
  return (
    <p className="rounded-md border border-linha p-4 font-serif text-leitura wrap-anywhere whitespace-pre-wrap md:p-6">
      {partes.map((p, i) => p.numeros.length ? (
        <mark key={i} className="bg-transparent text-inherit underline decoration-caneta decoration-2 underline-offset-4">
          {p.texto}
          {/* O número aparece onde a citação termina. */}
          {p.numeros.filter((n) => !partes[i + 1]?.numeros.includes(n)).map((n) => (
            <sup key={n} className="ml-0.5 inline-block font-sans text-[12px] font-semibold text-caneta">{n}</sup>
          ))}
        </mark>
      ) : p.texto)}
    </p>
  );
}
