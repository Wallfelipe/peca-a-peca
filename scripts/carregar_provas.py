"""Carrega os exames conferidos no Supabase pela API REST.

Uso: python scripts/carregar_provas.py [45 46 ...]
Lê SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY do ambiente ou do arquivo .env.

Pode ser repetido. Uma questão que já tem respostas, ou que um admin já
conferiu, só tem os temas atualizados. A situação de uma questão que já está
no banco nunca muda aqui: quem decide é o admin, em /admin/provas.
"""

import json
import os
import ssl
import sys
import urllib.error
import urllib.request
from decimal import Decimal
from pathlib import Path

import certifi

from validar_provas import escolher, ler, validar

ENV = Path(__file__).resolve().parent.parent / ".env"
# O Python do python.org no macOS não usa os certificados do sistema.
TLS = ssl.create_default_context(cafile=certifi.where())


def configuracao():
    valores = {}
    if ENV.exists():
        for linha in ENV.read_text("utf-8").splitlines():
            nome, igual, valor = linha.partition("=")
            if igual and not linha.lstrip().startswith("#"):
                valores[nome.strip()] = valor.strip().strip("\"'")
    valores.update(os.environ)
    faltando = [n for n in ("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY") if not valores.get(n)]
    if faltando:
        sys.exit(f"Preencha {' e '.join(faltando)} no arquivo .env.")
    return valores["SUPABASE_URL"].rstrip("/") + "/rest/v1", valores["SUPABASE_SERVICE_ROLE_KEY"]


class Banco:
    def __init__(self, base, chave):
        self.base = base
        self.cabecalhos = {"apikey": chave, "Content-Type": "application/json"}
        if chave.startswith("eyJ"):  # chave antiga, em formato JWT
            self.cabecalhos["Authorization"] = f"Bearer {chave}"

    def chamar(self, metodo, rota, corpo=None, prefer="return=representation"):
        dados = None
        if corpo is not None:
            dados = json.dumps(
                corpo, default=lambda d: float(d) if isinstance(d, Decimal) else str(d)
            ).encode()
        pedido = urllib.request.Request(
            f"{self.base}/{rota}", dados, {**self.cabecalhos, "Prefer": prefer}, method=metodo
        )
        try:
            with urllib.request.urlopen(pedido, timeout=30, context=TLS) as resposta:
                return json.loads(resposta.read() or "null")
        except urllib.error.HTTPError as erro:
            sys.exit(f"{metodo} {rota.split('?')[0]}: HTTP {erro.code} {erro.read().decode()[:400]}")
        except urllib.error.URLError as erro:
            sys.exit(f"Sem conexão com o Supabase: {erro.reason}")

    def upsert(self, tabela, chave, corpo):
        return self.chamar("POST", f"{tabela}?on_conflict={chave}", corpo,
                           "resolution=merge-duplicates,return=representation")


def carregar(banco, exame):
    exame_id = banco.upsert("exames", "numero,area", {
        "numero": exame["exame"], "area": exame["area"], "data_prova": exame["data_prova"],
        "arquivo_prova": exame["arquivo_prova"], "arquivo_espelho": exame["arquivo_espelho"],
    })[0]["id"]
    for q in exame["questoes"]:
        situacao = {k: q[k] for k in ("status_validacao", "nota_atualizacao", "temas")}
        atual = banco.chamar("GET", f"questoes?select=id,status_validacao&exame_id=eq.{exame_id}&ordem=eq.{q['ordem']}")
        questao_id = atual[0]["id"] if atual else None
        respondida = questao_id and banco.chamar(
            "GET", f"submissoes?select=id&questao_id=eq.{questao_id}&limit=1")
        if atual:
            situacao = {"temas": q["temas"]}
        if respondida or (atual and atual[0]["status_validacao"] != "pendente"):
            print(f"  ordem {q['ordem']}: já respondida ou conferida, atualizo só os temas")
        else:
            campos = ("tipo", "ordem", "enunciado", "peca_esperada", "texto_espelho",
                      "valor_maximo", "limite_linhas")
            # Fica "pendente" até os critérios entrarem, para nunca aparecer pela metade.
            questao_id = banco.upsert("questoes", "exame_id,ordem", {
                **{k: q[k] for k in campos}, "exame_id": exame_id, "status_validacao": "pendente",
            })[0]["id"]
            banco.upsert("criterios", "questao_id,ordem",
                         [{**c, "questao_id": questao_id} for c in q["criterios"]])
            banco.chamar("DELETE",
                         f"criterios?questao_id=eq.{questao_id}&ordem=gt.{len(q['criterios'])}")
        banco.chamar("PATCH", f"questoes?id=eq.{questao_id}", situacao)


def main():
    exames = [ler(c) for c in escolher(sys.argv[1:])]
    if not exames:
        sys.exit("Nenhum JSON em dados/extraidos.")
    com_erro = [e["exame"] for e in exames if validar(e)]
    if com_erro:
        sys.exit(f"Carga bloqueada. Rode validar_provas.py: exames {com_erro}")
    banco = Banco(*configuracao())
    for exame in exames:
        print(f"Exame {exame['exame']}")
        carregar(banco, exame)
    inconsistentes = banco.chamar("GET", "vw_provas_inconsistentes")
    if inconsistentes:
        sys.exit(f"Provas inconsistentes no banco: {inconsistentes}")
    print("Carga concluída, sem provas inconsistentes.")


if __name__ == "__main__":
    main()
