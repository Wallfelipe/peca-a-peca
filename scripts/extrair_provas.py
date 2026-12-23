"""Lê a prova e o espelho de cada exame e gera dados/extraidos/exame-XX.json.

Uso: python scripts/extrair_provas.py 45 46 47 [--forcar]

Nada é inventado: o que não for encontrado no PDF vira erro ou aviso. Toda
questão sai como "pendente" até uma pessoa comparar o JSON com o PDF.
"""

import argparse
import json
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path

import pdfplumber

RAIZ = Path(__file__).resolve().parent.parent
PDFS = RAIZ / "dados" / "pdfs"
SAIDA = RAIZ / "dados" / "extraidos"
# Temas sugeridos por IA a partir do espelho, um por ordem (0 a 4). Corrija lá.
TEMAS = json.loads((RAIZ / "dados" / "temas.json").read_text("utf-8"))

CABECALHO = re.compile(
    r"^(ORDEM DOS ADVOGADOS DO BRASIL|(?:\d+[ºO°]|[XVI]+) EXAME D[EO] ORDEM UNIFICADO(?:\s*– .*)?|"
    r"Prova Prático[- ]Profissional (?:Aplicada em|Página|ÁREA:|– ).*|ÁREA: .*|"
    r"PADRÃO DE RESPOSTA.*|PROVA PRÁTICO-PROFISSIONAL – PÁGINA \d+|"
    r"QUESTÃO \d – PÁGINA \d+|Página \d+|"
    r"“O gabarito preliminar da prova prático-profissional .*|"
    r"podendo ser alterado até a divulgação do padrão de respostas definitivo\.”|"
    r"“?Qualquer semelhança nominal e/ou situacional .*)$",
    re.I,
)
# Os exames antigos escrevem os títulos em maiúsculas e minúsculas.
TITULOS = {
    "Enunciado": "ENUNCIADO",
    "Gabarito Comentado": "GABARITO COMENTADO",
    "Distribuição dos Pontos": "DISTRIBUIÇÃO DOS PONTOS",
}
PONTUACAO = re.compile(r"^[\d.,/\s]*\d[.,]\d[\d.,/\s]*$")
# "B O divórcio...\n2.\n": o "B2." do PDF, com o número em subscrito.
SUBSCRITO = re.compile(r"^([AB]) (?=.*\n\d\.\n)")
INICIO_ITEM = re.compile(rf"^(?:\d+(?:\.\d+)?\.?\s|[AB]\s?\.\s)|{SUBSCRITO.pattern}")

# Citações legais. A norma só é atribuída quando o próprio texto a liga ao artigo.
_SUB = (
    r"(?:§\s*\d+º?|parágrafo único|caput|(?i:inciso)\s+[IVXLC]+|"
    r"alín\w*\s+\w\b|[IVXLC]+\b)"
)
_DISP = rf"[Aa]rt\.?\s*\d+(?:-[A-Z])?º?(?:(?:\s*,)?(?:\s*(?i:e/ou|ou|e))?\s*{_SUB})*"
_LIGA = r"\s*,?\s*(?:(?:(?i:e/ou|ou|e)|c/c\.?)\s+)?(?:(?:o|do|no)\s+)?"
_NORMA = r"(?:CRFB(?:/\d+)?|(?i:lei)(?: Complementar)?(?: nº)? [\d.]+/\d+|CPC)"
CITACAO = re.compile(
    rf"(?P<disp>{_DISP}(?:{_LIGA}{_DISP})*)\s*,?\s*(?P<ambos>(?:ambos|todos)\s+)?d[ao]\s+(?P<norma>{_NORMA})"
)


class ErroExtracao(Exception):
    pass


def compacto(texto):
    return re.sub(r"\s+", "", texto)


def linhas_da_pagina(pagina):
    """Linhas de texto com a posição da borda direita, sem cabeçalho e rodapé."""
    linhas = []
    for linha in pagina.extract_text_lines(return_chars=False):
        # (cid:3) e U+F020 são espaços de fontes sem mapa de caracteres.
        texto = re.sub(r"\(cid:3\)|\uf020", "", unicodedata.normalize("NFC", linha["text"])).strip()
        if texto == "UESTÃO" and linhas and re.fullmatch(r"Q \d", linhas[-1][0]):
            linhas[-1] = (f"QUESTÃO {linhas[-1][0][-1]}", linhas[-1][1])  # versalete
            continue
        if texto and not CABECALHO.match(texto):
            linhas.append((TITULOS.get(texto, texto), linha["x1"]))
    return linhas


def juntar_paragrafos(linhas):
    """Desfaz as quebras de linha do PDF e preserva as de parágrafo."""
    if not linhas:
        return ""
    margem = max(x1 for _, x1 in linhas)
    saida = linhas[0][0]
    for (anterior, x1), (atual, _) in zip(linhas, linhas[1:]):
        novo_item = re.match(r"^([AB]\)|\([a-z]+\)|Obs\.?:|- |ou$)", atual)
        fim = re.search(r"[.:;?!)]$", anterior) and x1 < margem - 12
        if anterior == "ou" or novo_item or fim:
            saida += "\n" + atual
        elif anterior.endswith("-"):  # "recém-" + "criada"
            saida += atual
        else:
            saida += " " + atual
    return saida


def entre(linhas, inicio, fim=None):
    """Linhas entre dois títulos. Devolve None se o início não existir."""
    textos = [t for t, _ in linhas]
    if inicio not in textos:
        return None
    a = textos.index(inicio) + 1
    b = textos.index(fim, a) if fim else len(textos)
    return linhas[a:b]


def ler_prova(caminho):
    """Enunciado e limite de linhas por ordem (0 = peça)."""
    enunciados, limites, atual = {}, {}, None
    with pdfplumber.open(caminho) as pdf:
        for pagina in pdf.pages:
            linhas = linhas_da_pagina(pagina)
            textos = [t for t, _ in linhas]
            questao = next(
                (m for t in textos if (m := re.fullmatch(r"QUESTÃO (\d)", t))), None
            )
            if "PEÇA PRÁTICO-PROFISSIONAL" in textos:
                atual = 0
                enunciados[0] = juntar_paragrafos(entre(linhas, "PEÇA PRÁTICO-PROFISSIONAL"))
            elif questao:
                atual = int(questao[1])
                enunciados[atual] = juntar_paragrafos(entre(linhas, questao[0]))
            elif atual is not None and textos and all(t.isdigit() for t in textos):
                # Folha pautada: o maior número impresso é o limite de linhas.
                limites[atual] = max(limites.get(atual, 0), *map(int, textos))
    return enunciados, limites


def extrair_fundamentos(descricao):
    texto = re.sub(r"\(\d,\d\d\)", "", descricao)
    texto = re.sub(r"\s+", " ", texto).replace(" ,", ",")
    achados = []
    for m in CITACAO.finditer(texto):
        dispositivos = list(re.finditer(_DISP, m["disp"]))
        for i, d in enumerate(dispositivos):
            ultimo = i == len(dispositivos) - 1
            seguinte = "" if ultimo else m["disp"][d.end():dispositivos[i + 1].start()]
            # "Art. 103 c/c o Art. 2º da Lei X": a norma vale só para o último.
            liga_norma = ultimo or m["ambos"] or "c/c" not in seguinte
            nome = re.sub(r"\s+", " ", d[0]).strip(" ,")
            valor = f"{nome}, {m['norma']}" if liga_norma else nome
            if valor not in achados:
                achados.append(valor)
    return achados


def montar_criterio(ordem, secao, bruto, pontos):
    linhas = SUBSCRITO.sub(r"\1 . ", bruto).split("\n")
    subitem = ""
    if re.match(r"^[AB]\s\.", linhas[0]):  # "A .1", com o número em subscrito
        soltos = [l for l in linhas if re.fullmatch(r"\d\.?", l)]
        if len(soltos) == 1:
            subitem = soltos[0][0]
            linhas.remove(soltos[0])
        linhas[0] = re.sub(r"^([AB])\s\.", r"\1.", linhas[0])
    descricao = re.sub(r"\s+", " ", " ".join(linhas)).strip()
    letra = re.match(r"^([AB])\.", descricao)
    valores = [float(v.replace(",", ".")) for v in re.findall(r"\d,\d\d", compacto(pontos).replace(".", ","))]
    return {
        "ordem": ordem,
        "item": letra[1] + subitem if letra else secao,
        "descricao": descricao,
        "valores_permitidos": valores,
        "valor_maximo": max(valores),
        "fundamentos": extrair_fundamentos(descricao),
    }


def ler_criterios(paginas):
    """Percorre a tabela de distribuição de pontos, que pode mudar de página."""
    brutos, secao, alvo, dentro = [], None, None, False
    letras_tabela = Counter()
    for pagina in paginas:
        for tabela in pagina.find_tables():
            for celulas in tabela.extract():
                cheias = [unicodedata.normalize("NFC", c).strip() for c in celulas if c and c.strip()]
                if "ITEM" in cheias and "PONTUAÇÃO" in cheias:
                    dentro = True
                    continue
                if not dentro or not cheias:
                    continue
                conteudo = compacto("".join(cheias))
                pontos = cheias.pop() if PONTUACAO.match(cheias[-1]) else None
                texto = "\n".join(cheias)
                if all(CABECALHO.match(l) for l in texto.split("\n")):
                    continue  # caixa de aviso no topo da página
                letras_tabela.update(conteudo)
                if pontos:
                    if not INICIO_ITEM.match(texto):
                        raise ErroExtracao(f"critério sem numeração: {texto[:60]!r}")
                    alvo = {"secao": secao, "texto": texto, "pontos": pontos}
                    brutos.append(alvo)
                elif None in celulas and celulas[-1] is None and alvo:
                    alvo["texto"] += "\n" + texto  # linha seguinte da mesma célula
                elif brutos and alvo and texto[0].islower():
                    alvo["texto"] += "\n" + texto  # critério cortado pela página
                else:
                    # Título de seção ou nota introdutória, que não vale ponto.
                    alvo = {"texto": texto}
                    if len(texto) < 40:
                        secao = texto
    criterios = [
        montar_criterio(i, b["secao"], b["texto"], b["pontos"])
        for i, b in enumerate(brutos, 1)
    ]
    itens = [c["item"] for c in criterios]
    for c in criterios:  # "A1" sem "A2" é só "A"
        if c["item"] and re.fullmatch(r"[AB]\d", c["item"]):
            if sum(i[0] == c["item"][0] for i in itens) == 1:
                c["item"] = c["item"][0]
    return criterios, letras_tabela


def ler_espelho(caminho):
    """Gabarito, critérios e enunciado repetido no espelho, por ordem."""
    grupos, data = {}, None
    with pdfplumber.open(caminho) as pdf:
        atual = None
        for pagina in pdf.pages:
            texto = pagina.extract_text() or ""
            if m := re.search(r"Aplicada em (\d\d)/(\d\d)/(\d{4})", texto):
                data = f"{m[3]}-{m[2]}-{m[1]}"
            if m := re.search(r"(?:PADRÃO DE RESPOSTA – (?:PEÇA|QUESTÃO 0?(\d))|^(?:PEÇA PRÁTICO-PROFISSIONAL|QUESTÃO (\d))$)", texto, re.M):
                atual = int(m[1] or m[2] or 0)
            if atual is None:
                raise ErroExtracao("página do espelho sem identificação de questão")
            grupos.setdefault(atual, []).append(pagina)

        resultado = {}
        for ordem, paginas in grupos.items():
            linhas = [l for p in paginas for l in linhas_da_pagina(p)]
            gabarito = entre(linhas, "GABARITO COMENTADO", "DISTRIBUIÇÃO DOS PONTOS")
            if gabarito is None:
                raise ErroExtracao(f"ordem {ordem}: gabarito comentado não encontrado")
            enunciado = entre(linhas, "ENUNCIADO", "GABARITO COMENTADO")
            criterios, letras_tabela = ler_criterios(paginas)
            # Prova de que nenhuma linha da tabela se perdeu: mesmas letras no
            # texto corrido da página e nas células extraídas.
            corrido = "".join(t for t, _ in entre(linhas, "DISTRIBUIÇÃO DOS PONTOS"))
            corrido = compacto(corrido).replace("PONTUAÇÃO", "", 1).replace("ITEM", "", 1)
            resultado[ordem] = {
                "texto_espelho": juntar_paragrafos(gabarito),
                "enunciado": juntar_paragrafos(enunciado or []),
                "criterios": criterios,
                "tabela_integra": Counter(corrido) == letras_tabela,
            }
    return resultado, data


def extrair(numero):
    def achar(tipo):
        arquivos = sorted(PDFS.glob(f"OAB {numero} - * {tipo}*.pdf"))
        if len(arquivos) != 1:
            raise ErroExtracao(f"esperado 1 PDF de {tipo}, achei {len(arquivos)}")
        return arquivos[0]

    prova, espelho = achar("Prova"), achar("Espelho")
    enunciados, limites = ler_prova(prova)
    gabaritos, data = ler_espelho(espelho)
    if set(enunciados) != set(gabaritos):
        raise ErroExtracao(f"prova tem {sorted(enunciados)}, espelho tem {sorted(gabaritos)}")

    avisos, questoes = [], []
    if str(numero) not in TEMAS:
        avisos.append("sem temas em dados/temas.json")
    for ordem in sorted(enunciados):
        g = gabaritos[ordem]
        nome = "peça" if ordem == 0 else f"questão {ordem}"
        valores = re.findall(r"\(Valor:\s*(\d,\d\d)\)", enunciados[ordem])
        if not valores:
            raise ErroExtracao(f"{nome}: valor não encontrado no enunciado")
        peca = re.search(
            r"A peça (?:adequada|processual a ser apresentada) .*?é [ao] (.+?)(?:\.(?:\s|$)| \(Art\.)",
            g["texto_espelho"], re.S)
        if ordem == 0 and not peca:
            avisos.append(f"{nome}: peça esperada não identificada")
        if ordem not in limites:
            avisos.append(f"{nome}: limite de linhas não encontrado")
        if not g["tabela_integra"]:
            avisos.append(f"{nome}: a tabela de pontos difere do texto da página")
        if not g["enunciado"]:
            avisos.append(f"{nome}: espelho sem enunciado para comparar")
        elif compacto(g["enunciado"]) != compacto(enunciados[ordem]):
            avisos.append(f"{nome}: enunciado da prova difere do repetido no espelho")
        questoes.append({
            "tipo": "peca" if ordem == 0 else "questao",
            "ordem": ordem,
            "enunciado": enunciados[ordem],
            "peca_esperada": peca[1] if ordem == 0 and peca else None,
            "texto_espelho": g["texto_espelho"],
            "valor_maximo": round(sum(float(v.replace(",", ".")) for v in valores), 2),
            "limite_linhas": limites.get(ordem),
            "temas": TEMAS.get(str(numero), [[]] * 5)[ordem],
            "status_validacao": "pendente",
            "nota_atualizacao": None,
            "criterios": g["criterios"],
        })
    exame = {
        "exame": numero,
        "area": "constitucional",
        "data_prova": data,
        "arquivo_prova": prova.name,
        "arquivo_espelho": espelho.name,
        "questoes": questoes,
    }
    return exame, avisos


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("exames", nargs="+", type=int)
    p.add_argument("--forcar", action="store_true", help="sobrescreve JSON já existente")
    args = p.parse_args()
    falhou = False
    for numero in args.exames:
        destino = SAIDA / f"exame-{numero}.json"
        if destino.exists() and not args.forcar:
            print(f"Exame {numero}: {destino.name} já existe e pode ter revisão humana. "
                  "Use --forcar para refazer.")
            falhou = True
            continue
        try:
            exame, avisos = extrair(numero)
        except (ErroExtracao, ValueError) as erro:
            print(f"Exame {numero}: ERRO: {erro}")
            falhou = True
            continue
        destino.write_text(json.dumps(exame, ensure_ascii=False, indent=2) + "\n", "utf-8")
        print(f"Exame {numero}: {len(exame['questoes'])} itens em {destino.name}")
        for aviso in avisos:
            print(f"  aviso: {aviso}")
    sys.exit(falhou)


if __name__ == "__main__":
    main()
