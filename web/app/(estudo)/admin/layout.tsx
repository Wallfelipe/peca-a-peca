import { contarPendencias } from "@/lib/admin";
import { exigirAdmin } from "@/lib/sessao";
import { Abas } from "./abas";

export default async function Area({ children }: LayoutProps<"/admin">) {
  await exigirAdmin();
  const n = await contarPendencias();
  return (
    <>
      <Abas itens={[
        { href: "/admin/usuarios", nome: "Usuários", pendentes: n.usuarios },
        { href: "/admin/provas", nome: "Provas", pendentes: n.provas },
        { href: "/admin/revisao", nome: "Revisão", pendentes: n.revisoes },
        { href: "/admin/monitoramento", nome: "Monitoramento", pendentes: 0 },
      ]} />
      {children}
    </>
  );
}
