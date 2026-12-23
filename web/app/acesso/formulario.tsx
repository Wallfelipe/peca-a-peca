"use client";

import { useActionState, useState, type ComponentProps } from "react";
import { criarConta, entrar, type EstadoAcesso } from "./acoes";

type Aba = "entrar" | "criar";

function Campo({ rotulo, ...campo }: { rotulo: string } & ComponentProps<"input">) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-rotulo">{rotulo}</span>
      <input required className="campo" {...campo} />
    </label>
  );
}

function Mensagem({ estado }: { estado: EstadoAcesso }) {
  if (estado.erro)
    return (
      <p role="alert" className="rounded-md bg-veu px-3 py-2 text-apoio">
        <span aria-hidden className="mr-2 font-bold text-caneta">!</span>{estado.erro}
      </p>
    );
  if (estado.aviso)
    return <p role="status" className="rounded-md border border-linha bg-quente px-3 py-2 text-apoio">{estado.aviso}</p>;
  return null;
}

function Reenviar({ estado, ocupado }: { estado: EstadoAcesso; ocupado: boolean }) {
  if (!estado.reenviar) return null;
  return (
    <button name="intencao" value="reenviar" formNoValidate disabled={ocupado} className="elo min-h-11 text-rotulo">
      Enviar o link de novo
    </button>
  );
}

export function Formulario({ inicial }: { inicial: EstadoAcesso }) {
  const [aba, setAba] = useState<Aba>("entrar");
  const [login, acaoEntrar, entrando] = useActionState<EstadoAcesso, FormData>(entrar, inicial);
  const [cadastro, acaoCriar, criando] = useActionState<EstadoAcesso, FormData>(criarConta, {});

  const botaoAba = (nome: Aba, texto: string) => (
    <button type="button" role="tab" id={`aba-${nome}`} aria-selected={aba === nome}
      aria-controls={`painel-${nome}`} onClick={() => setAba(nome)}
      className="-mb-px min-h-11 border-b-2 border-transparent py-2 text-rotulo-g text-cinza transition-colors hover:text-grafite aria-selected:border-caneta aria-selected:text-grafite lg:py-4">
      {texto}
    </button>
  );

  return (
    <section aria-label="Acesso à plataforma" className="flex flex-col gap-6 rounded-lg border border-linha p-6 lg:p-8">
      <div role="tablist" aria-label="Modo de acesso" className="flex gap-8 border-b border-linha">
        {botaoAba("entrar", "Entrar")}
        {botaoAba("criar", "Criar conta")}
      </div>

      <form id="painel-entrar" role="tabpanel" aria-labelledby="aba-entrar" hidden={aba !== "entrar"}
        action={acaoEntrar} className="flex flex-col gap-4 lg:gap-6 [&[hidden]]:hidden">
        <div className="flex flex-col gap-1">
          <h2 className="text-titulo-m">Acesse seu histórico de treinos</h2>
          <p className="text-apoio text-cinza">Entre com seu e-mail e sua senha.</p>
        </div>
        <Campo rotulo="E-mail" name="email" type="email" autoComplete="username"
          placeholder="voce@exemplo.com.br" defaultValue={login.email} />
        <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password"
          placeholder="Digite sua senha" />
        <Mensagem estado={login} />
        <div className="flex flex-col gap-2 pt-1">
          <button disabled={entrando} className="botao botao-principal">
            {entrando ? "Entrando..." : "Entrar na plataforma"}
          </button>
          <button type="button" onClick={() => setAba("criar")} className="botao botao-secundario">
            Criar conta gratuita
          </button>
          <Reenviar estado={login} ocupado={entrando} />
        </div>
        <p className="text-apoio text-pretty text-cinza">
          Depois da aprovação da sua conta, você recebe 1 correção completa gratuita para testar o espelho.
        </p>
      </form>

      <form id="painel-criar" role="tabpanel" aria-labelledby="aba-criar" hidden={aba !== "criar"}
        action={acaoCriar} className="flex flex-col gap-4 lg:gap-6 [&[hidden]]:hidden">
        <div className="flex flex-col gap-1">
          <h2 className="text-titulo-m">Comece seu primeiro treino hoje</h2>
          <p className="text-apoio text-cinza">Crie sua conta sem cartão de crédito. O acesso é liberado depois da aprovação.</p>
        </div>
        <Campo rotulo="Nome completo" name="nome" autoComplete="name" maxLength={120}
          placeholder="Como prefere ser chamada" defaultValue={cadastro.nome} />
        <Campo rotulo="E-mail" name="email" type="email" autoComplete="email"
          placeholder="voce@exemplo.com.br" defaultValue={cadastro.email} />
        <Campo rotulo="Criar senha" name="nova-senha" type="password" autoComplete="new-password"
          minLength={8} placeholder="Mínimo de 8 caracteres" />
        <Mensagem estado={cadastro} />
        <div className="flex flex-col gap-2 pt-1">
          <button disabled={criando} className="botao botao-principal">
            {criando ? "Criando..." : "Criar conta gratuita"}
          </button>
          <button type="button" onClick={() => setAba("entrar")} className="botao botao-secundario">
            Já tenho conta
          </button>
          <Reenviar estado={cadastro} ocupado={criando} />
        </div>
      </form>
    </section>
  );
}
