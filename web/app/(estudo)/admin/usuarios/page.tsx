import type { Metadata } from "next";
import { listarUsuarios, type Usuario } from "@/lib/admin";
import { exigirAdmin } from "@/lib/sessao";
import { Controles } from "./controles";

export const metadata: Metadata = { title: "Usuários" };

const data = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short" });
const papel = (u: Usuario) => (u.papel === "admin" ? "Admin" : u.suspenso ? "Suspenso" : u.papel === "user" ? "Usuário" : "Aguardando aprovação");

function Lista({ itens, eu }: { itens: Usuario[]; eu: string }) {
  return (
    <ul className="divide-y divide-linha border-y border-linha">
      {itens.map((u) => (
        <li key={u.id} className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between md:gap-8">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-semibold wrap-anywhere">{u.nome}</p>
            <p className="text-apoio wrap-anywhere">{u.email}</p>
            <p className="text-apoio text-cinza tabular-nums">
              {papel(u)} · Desde {data.format(new Date(u.criadoEm))} · {u.respostas === 1 ? "1 resposta" : `${u.respostas} respostas`}
            </p>
          </div>
          {u.id === eu ? <span className="shrink-0 text-apoio text-cinza">Você</span> : <Controles key={u.papel} usuario={u} />}
        </li>
      ))}
    </ul>
  );
}

export default async function Usuarios() {
  const admin = await exigirAdmin();
  const todos = await listarUsuarios();
  const novos = todos.filter((u) => u.papel === "pending_approval" && !u.suspenso);
  const demais = todos.filter((u) => !novos.includes(u));
  return (
    <>
      <h1 className="text-titulo-g">Usuários</h1>
      <section aria-labelledby="novos" className="flex flex-col gap-4">
        <h2 id="novos" className="text-titulo-m">Esperando aprovação</h2>
        {novos.length ? <Lista itens={novos} eu={admin.id} />
          : <p className="border-y border-linha py-4 text-cinza">Ninguém esperando. Contas novas aparecem aqui depois que a pessoa confirma o e-mail.</p>}
      </section>
      <section aria-labelledby="demais" className="flex flex-col gap-4">
        <h2 id="demais" className="text-titulo-m">Todas as pessoas</h2>
        <Lista itens={demais} eu={admin.id} />
      </section>
    </>
  );
}
