import type { Metadata } from "next";
import { Public_Sans, Source_Serif_4 } from "next/font/google";
import "./globals.css";

const interfaceFonte = Public_Sans({ variable: "--fonte-interface", subsets: ["latin"] });
const leitura = Source_Serif_4({ variable: "--fonte-leitura", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Peça a Peça", template: "%s | Peça a Peça" },
  description: "Treino da 2ª fase em Direito Constitucional, com correção pelo espelho.",
};

export default function Raiz({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${interfaceFonte.variable} ${leitura.variable}`}>
      <body className="min-h-dvh font-sans text-corpo">{children}</body>
    </html>
  );
}
