"""Confere os JSONs de dados/extraidos e bloqueia a carga se algo não fechar.

Uso: python scripts/validar_provas.py [45 46 ...]
"""

import json
import sys
from decimal import Decimal
from pathlib import Path

DADOS = Path(__file__).resolve().parent.parent / "dados"
EXTRAIDOS = DADOS / "extraidos"
TOPICOS = {t for area in json.loads((DADOS / "topicos.json").read_text("utf-8")).values() for t in area}
STATUS = {"pendente", "validada", "desatualizada"}


def ler(caminho):
    # Decimal evita que 0,10 + 0,20 deixe de ser 0,30.
    return json.loads(caminho.read_text("utf-8"), parse_float=Decimal)


def escolher(argumentos):
    if argumentos:
        return [EXTRAIDOS / f"exame-{int(n)}.json" for n in argumentos]
    return sorted(EXTRAIDOS.glob("exame-*.json"))


def validar(exame):
    erros = []
    questoes = exame["questoes"]
    ordens = sorted(q["ordem"] for q in questoes)
    if ordens != [0, 1, 2, 3, 4] or any(
        (q["tipo"] == "peca") != (q["ordem"] == 0) for q in questoes
    ):
        erros.append(f"esperado 1 peça e 4 questões, achei ordens {ordens}")
    for q in questoes:
        nome = "peça" if q["ordem"] == 0 else f"questão {q['ordem']}"
        for campo in ("enunciado", "texto_espelho"):
            if not (q[campo] or "").strip():
                erros.append(f"{nome}: falta {campo}")
        if q["tipo"] == "peca" and not q["peca_esperada"]:
            erros.append(f"{nome}: falta peca_esperada")
        if q["status_validacao"] not in STATUS:
            erros.append(f"{nome}: status {q['status_validacao']!r} inválido")
        if q["status_validacao"] == "desatualizada" and not q["nota_atualizacao"]:
            erros.append(f"{nome}: questão desatualizada sem nota_atualizacao")
        if not q["temas"] or not set(q["temas"]) <= TOPICOS:
            erros.append(f"{nome}: sem temas ou com tema fora de dados/topicos.json")
        if not q["criterios"]:
            erros.append(f"{nome}: sem critérios")
        if [c["ordem"] for c in q["criterios"]] != list(range(1, len(q["criterios"]) + 1)):
            erros.append(f"{nome}: critérios fora de ordem")
        for c in q["criterios"]:
            v = c["valores_permitidos"]
            if not c["descricao"].strip():
                erros.append(f"{nome}, critério {c['ordem']}: sem descrição")
            if 0 not in v or v != sorted(set(v)) or c["valor_maximo"] != max(v):
                erros.append(f"{nome}, critério {c['ordem']}: faixa de pontos {v} inválida")
        soma = sum(c["valor_maximo"] for c in q["criterios"])
        if soma != q["valor_maximo"]:
            erros.append(f"{nome}: critérios somam {soma}, a questão vale {q['valor_maximo']}")
    total = sum(q["valor_maximo"] for q in questoes)
    if total != 10:
        erros.append(f"o exame soma {total}, e não 10,00")
    return erros


def main():
    arquivos = escolher(sys.argv[1:])
    if not arquivos:
        sys.exit("Nenhum JSON em dados/extraidos.")
    falhou = False
    for caminho in arquivos:
        exame = ler(caminho)
        erros = validar(exame)
        falhou = falhou or bool(erros)
        validadas = sum(q["status_validacao"] == "validada" for q in exame["questoes"])
        print(f"{caminho.name}: {'ERRO' if erros else 'ok'}, "
              f"{validadas} de {len(exame['questoes'])} validadas por uma pessoa")
        for erro in erros:
            print(f"  {erro}")
    sys.exit(falhou)


if __name__ == "__main__":
    main()
