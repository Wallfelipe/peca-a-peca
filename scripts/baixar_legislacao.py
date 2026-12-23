"""Baixa a legislação de fontes oficiais e grava um JSON por norma.

Uso: python scripts/baixar_legislacao.py
Fontes: normas.leg.br (Congresso Nacional) e legin (Câmara dos Deputados).
Saída: dados/legislacao/*.json, um trecho por artigo. Artigos longos viram
vários trechos, todos com o caput.
"""

import html
import json
import re
import ssl
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

import certifi

RAIZ = Path(__file__).resolve().parent.parent
SAIDA = RAIZ / "dados" / "legislacao"
TLS = ssl.create_default_context(cafile=certifi.where())
LIMITE = 2500  # caracteres por trecho

LEGIN = "https://www2.camara.leg.br/legin/fed/lei/"
CAMARA = {
    "Lei 9.868/1999": "1999/lei-9868-10-novembro-1999-369587-normaatualizada-pl.html",
    "Lei 9.882/1999": "1999/lei-9882-3-dezembro-1999-369889-publicacaooriginal-1-pl.html",
    "Lei 12.016/2009": "2009/lei-12016-7-agosto-2009-590271-normaatualizada-pl.html",
    "Lei 9.507/1997": "1997/lei-9507-12-novembro-1997-365372-publicacaooriginal-1-pl.html",
    "Lei 4.717/1965": "1960-1969/lei-4717-29-junho-1965-377818-normaatualizada-pl.html",
    "Lei 7.347/1985": "1980-1987/lei-7347-24-julho-1985-356939-normaatualizada-pl.html",
    "Lei 11.417/2006": "2006/lei-11417-19-dezembro-2006-548408-publicacaooriginal-63540-pl.html",
}
CONGRESSO = {
    "CF/88": "urn:lex:br:federal:constituicao:1988-10-05;1988",
    "Lei 13.300/2016": "urn:lex:br:federal:lei:2016-06-23;13300",
    "CPC": "urn:lex:br:federal:lei:2015-03-16;13105",
}


def baixar(url):
    pedido = urllib.request.Request(url, headers={"User-Agent": "treino-oab/1.0"})
    with urllib.request.urlopen(pedido, timeout=50, context=TLS) as r:
        return r.read().decode("utf-8")


def limpar(texto):
    texto = html.unescape(re.sub(r"<[^>]+>", "", texto)).replace("\xa0", " ")
    return re.sub(r"\s+", " ", texto).strip()


def lista(valor):
    return valor if isinstance(valor, list) else [valor] if valor else []


def em_vigor(no):
    """Redação vigente do dispositivo, ou None se foi revogado."""
    versoes = [v for v in lista(no.get("workExample"))
               if v.get("legislationLegalForce") != "NotInForce"
               and v.get("legislationDate", "") <= date.today().isoformat()]
    return max(versoes, key=lambda v: v.get("legislationDate", "")) if versoes else None


def linhas_do_artigo(no):
    versao = em_vigor(no)
    if not versao:
        return []
    texto = limpar(f"{versao.get('name') or ''} {versao.get('text') or ''}")
    saida = [texto] if texto else []
    for filho in lista(no.get("hasPart")):
        saida += linhas_do_artigo(filho)
    return saida


def artigos_congresso(dados):
    def visitar(no):
        # O sufixo ",emc-45-..." marca o artigo incluído por emenda.
        if re.search(r"!art\d+(-\d+)*(,[a-z0-9-]+)?$", no.get("legislationIdentifier", "")):
            linhas = linhas_do_artigo(no)
            if len(linhas) > 1:
                # O rótulo "Art. 5º" vem separado do caput.
                artigo = [f"{linhas[0]} {linhas[1]}", *linhas[2:]]
                vigentes = [l for l in artigo if not re.search(r"\((Revogad|Reposicionad)[oa]\)$", l)]
                if vigentes:
                    yield [artigo[0], *[l for l in vigentes if l != artigo[0]]]
            return
        for filho in lista(no.get("hasPart")):
            yield from visitar(filho)
    return list(visitar({"hasPart": dados["hasPart"]}))


def artigos_camara(pagina):
    pagina = re.sub(r"(?s)<(script|style)\b.*?</\1>", "", pagina)
    paragrafos = [limpar(p) for p in re.split(r"(?i)</?(?:p|br|div|h\d|li)\b[^>]*>", pagina)]
    artigos = []
    for p in filter(None, paragrafos):
        if re.match(r"(Brasília|Senado Federal|Rio de Janeiro), ", p) and artigos:
            break
        if re.match(r"Art\. ?\d", p):
            artigos.append([p])
        elif artigos and not re.match(r"(CAPÍTULO|TÍTULO|SEÇÃO|Seção|Capítulo) ", p):
            artigos[-1].append(p)
    return artigos


def dividir(norma, linhas, url):
    dispositivo = re.match(r"Art\. ?([\d.]+(?: ?[º°o]\b)?(?: ?-[A-Z]+\b)?)", linhas[0])
    if not dispositivo:
        sys.exit(f"{norma}: artigo sem número: {linhas[0][:80]}")
    nome = "art. " + re.sub(r"[.\s]", "", dispositivo[1]).replace("°", "º").replace("o", "º")
    blocos, atual = [], []
    for linha in linhas[1:]:
        # Alínea nunca se separa do inciso a que pertence.
        if atual and not re.match(r"[a-z] ?[)–-]", linha) and len(linhas[0]) + sum(map(len, atual)) + len(linha) > LIMITE:
            blocos.append(atual)
            atual = []
        atual.append(linha)
    blocos.append(atual)
    return [{
        "norma": norma, "dispositivo": nome, "parte": i, "fonte_url": url,
        "consultado_em": date.today().isoformat(),
        "texto": "\n".join([linhas[0], *bloco]),
    } for i, bloco in enumerate(blocos, 1)]


def citados_no_cpc():
    numeros = {"988", "989", "990", "991", "992", "993", "300", "311", "319"}
    for arquivo in (RAIZ / "dados" / "extraidos").glob("*.json"):
        for trecho in re.findall(r"[^;()]{0,120}CPC", arquivo.read_text("utf-8")):
            citacoes = re.findall(r"Art\. (\d+)", trecho)
            numeros.update(citacoes[-1:])
    return numeros


def processar(item):
    norma, origem = item
    if norma in CAMARA:
        url = LEGIN + origem
        artigos = artigos_camara(baixar(url))
    else:
        url = f"https://normas.leg.br/?urn={origem}"
        consulta = urllib.parse.urlencode({"urn": origem, "tipo_documento": "maior-detalhe"})
        artigos = artigos_congresso(json.loads(
            baixar(f"https://normas.leg.br/api/public/normas?{consulta}")))
    trechos = [t for linhas in artigos for t in dividir(norma, linhas, url)]
    if norma == "CPC":
        citados = citados_no_cpc()
        trechos = [t for t in trechos if re.sub(r"\D", "", t["dispositivo"]) in citados]
    if not trechos:
        sys.exit(f"{norma}: nenhum artigo encontrado. A página mudou?")
    nome = re.sub(r"[^a-z0-9]+", "-", norma.lower()).strip("-")
    (SAIDA / f"{nome}.json").write_text(
        json.dumps(trechos, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return norma, len({t["dispositivo"] for t in trechos}), len(trechos)


if __name__ == "__main__":
    SAIDA.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(5) as fila:
        for norma, artigos, trechos in fila.map(processar, {**CONGRESSO, **CAMARA}.items()):
            print(f"{norma}: {artigos} artigos, {trechos} trechos")
