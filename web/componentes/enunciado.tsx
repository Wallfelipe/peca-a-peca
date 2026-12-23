/** Texto da questão, com os itens A) e B) separados do caso. */
export function Enunciado({ texto }: { texto: string }) {
  const paragrafos = texto.split("\n");
  const inicio = paragrafos.findIndex((p) => /^A\)/.test(p));
  const corpo = inicio < 0 ? paragrafos : paragrafos.slice(0, inicio);
  const itens = inicio < 0 ? [] : paragrafos.slice(inicio);
  return (
    <>
      {corpo.map((p, i) => <p key={i} className="text-pretty">{p}</p>)}
      {itens.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-linha pt-2">
          {itens.map((p, i) => {
            const letra = p.match(/^[A-Z]\)/)?.[0];
            return (
              <p key={i} className="text-pretty">
                {letra && <strong className="font-semibold">{letra}</strong>}{p.slice(letra?.length ?? 0)}
              </p>
            );
          })}
        </div>
      )}
    </>
  );
}
