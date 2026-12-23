"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { descartarRascunho } from "@/lib/rascunho";

/** Consulta o andamento a cada 3 segundos. */
export function Acompanhar() {
  const router = useRouter();
  const [demorou, setDemorou] = useState(false);
  useEffect(() => {
    const consulta = setInterval(() => router.refresh(), 3000);
    const aviso = setTimeout(() => setDemorou(true), 120_000);
    return () => {
      clearInterval(consulta);
      clearTimeout(aviso);
    };
  }, [router]);
  return (
    <p role="status" className="text-apoio text-cinza empty:hidden">
      {demorou && "Está demorando mais que o normal. Você pode sair e voltar depois."}
    </p>
  );
}

export function DescartarRascunho(p: { usuario: string; questao: number; texto: string }) {
  useEffect(() => descartarRascunho(p.usuario, p.questao, p.texto), [p.usuario, p.questao, p.texto]);
  return null;
}
