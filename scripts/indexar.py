"""Gera os embeddings da legislação, das súmulas, das questões e dos espelhos.

Uso: python scripts/indexar.py [--conferir]
Lê SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY e OPENAI_API_KEY do arquivo .env.

Pode ser repetido: trechos já indexados são ignorados pelo hash. Trechos que
saíram da base são apagados, menos os que alguma correção já citou.
--conferir só mostra o que mudaria, sem chamar a OpenAI nem gravar.

Súmulas: crie dados/legislacao/sumulas.txt com uma por linha, no formato
"Súmula Vinculante 47: texto oficial".
"""

import hashlib
import json
import os
import re
import sys
import urllib.error
import urllib.request
import uuid
from collections import Counter
from datetime import date, datetime, timezone

from carregar_provas import ENV, TLS, Banco, configuracao
from validar_provas import escolher, ler

LEGISLACAO = ENV.parent / "dados" / "legislacao"
MODELO = "text-embedding-3-small"
LOTE = 64


def documento(texto, **metadata):
    chave = json.dumps([metadata["tipo"], metadata.get("questao_id"), texto], ensure_ascii=False)
    metadata["hash"] = hashlib.sha256(chave.encode()).hexdigest()
    return {"content": texto, "metadata": metadata}


def da_legislacao():
    for arquivo in sorted(LEGISLACAO.glob("*.json")):
        for t in json.loads(arquivo.read_text("utf-8")):
            meta = {k: t[k] for k in ("norma", "dispositivo", "parte", "fonte_url", "consultado_em")}
            yield documento(f"{t['norma']}, {t['texto']}", tipo="legislacao", **meta)


def das_sumulas():
    arquivo = LEGISLACAO / "sumulas.txt"
    if not arquivo.exists():
        print("Aviso: sem dados/legislacao/sumulas.txt. As súmulas não serão indexadas.")
        return
    data = date.fromtimestamp(arquivo.stat().st_mtime).isoformat()
    for n, linha in enumerate(filter(str.strip, arquivo.read_text("utf-8").splitlines()), 1):
        m = re.match(r"(Súmula(?: Vinculante)?) (?:nº )?(\d+)\s*[:.–-]\s*(.{15,})", linha.strip())
        if not m:
            sys.exit(f"sumulas.txt, linha {n}: use 'Súmula Vinculante 47: texto'")
        yield documento(linha.strip(), tipo="sumula", norma="STF",
                        dispositivo=f"{m[1]} {m[2]}", consultado_em=data,
                        fonte_url="https://portal.stf.jus.br/jurisprudencia/sumariosumulas.asp")


def das_provas(ids):
    for q, exame in ((q, e["exame"]) for e in map(ler, escolher([])) for q in e["questoes"]):
        base = {"exame": exame, "questao_id": ids[exame, q["ordem"]]}
        yield documento(q["enunciado"], tipo="questao", temas=q["temas"], **base)
        # Um trecho por item (A, B); na peça, um por parágrafo do espelho.
        partes = re.split(r"\n(?=[A-E]\) )" if q["ordem"] else r"\n", q["texto_espelho"])
        for i, parte in enumerate((p.strip() for p in partes), 1):
            if len(parte) > 40:
                yield documento(parte, tipo="espelho", parte=i, **base)


def embeddings(chave, textos):
    pedido = urllib.request.Request(
        os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1") + "/embeddings",
        json.dumps({"model": MODELO, "input": textos}).encode(),
        {"Authorization": f"Bearer {chave}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(pedido, timeout=90, context=TLS) as r:
            dados = json.load(r)
    except urllib.error.HTTPError as erro:
        raise RuntimeError(f"OpenAI respondeu HTTP {erro.code}") from None
    vetores = [d["embedding"] for d in sorted(dados["data"], key=lambda d: d["index"])]
    return vetores, dados["usage"]["total_tokens"]


def valor_env(nome):
    if os.environ.get(nome):
        return os.environ[nome]
    m = re.search(rf"^{nome}=[ \t]*(\S+)", ENV.read_text("utf-8"), re.M) if ENV.exists() else None
    return m[1].strip("\"'") if m else None


def paginas(banco, rota):
    linhas, inicio = [], 0
    while pagina := banco.chamar("GET", f"{rota}&order=id&limit=1000&offset={inicio}"):
        linhas += pagina
        inicio += len(pagina)
    return linhas


def main():
    banco = Banco(*configuracao())
    ids = {(q["exames"]["numero"], q["ordem"]): q["id"]
           for q in banco.chamar("GET", "questoes?select=id,ordem,exames(numero)")}
    docs = {d["metadata"]["hash"]: d
            for fonte in (da_legislacao(), das_sumulas(), das_provas(ids)) for d in fonte}
    atuais = {d["hash"]: d["id"] for d in paginas(banco, "documents?select=id,hash:metadata->>hash")}
    novos = [d for h, d in docs.items() if h not in atuais]
    citados = {f["document_id"] for f in banco.chamar("GET", "correcao_fontes?select=document_id")}
    velhos = [i for h, i in atuais.items() if h not in docs and i not in citados]
    print("Base:", dict(Counter(d["metadata"]["tipo"] for d in docs.values())))
    print(f"Novos: {len(novos)}. Sem uso, a apagar: {len(velhos)}.")
    if "--conferir" in sys.argv:
        return
    chave = valor_env("OPENAI_API_KEY")
    if novos and not chave:
        sys.exit("Preencha OPENAI_API_KEY no arquivo .env.")

    execucao = banco.chamar("POST", "execucoes", {
        "workflow": "indexar", "execucao_id": str(uuid.uuid4())})[0]["id"]
    tokens, fim = 0, {"status": "falha", "etapa_erro": "embeddings"}
    try:
        for i in range(0, len(novos), LOTE):
            lote = novos[i:i + LOTE]
            vetores, usados = embeddings(chave, [d["content"] for d in lote])
            tokens += usados
            banco.chamar("POST", "documents",
                         [{**d, "embedding": v} for d, v in zip(lote, vetores, strict=True)],
                         "return=minimal")
            print(f"  {i + len(lote)} de {len(novos)}")
        if velhos:
            banco.chamar("DELETE", f"documents?id=in.({','.join(map(str, velhos))})")
        fim = {"status": "sucesso"}
    except Exception as erro:
        fim["mensagem_erro"] = str(erro)[:300]
        raise
    finally:
        banco.chamar("PATCH", f"execucoes?id=eq.{execucao}", {
            **fim, "tokens_entrada": tokens,
            "finalizado_em": datetime.now(timezone.utc).isoformat()})
    print(f"Indexação concluída. Tokens: {tokens}.")


if __name__ == "__main__":
    main()
