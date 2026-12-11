#!/usr/bin/env python3
"""Painel de Parcelamentos da equipe Moreira (pasta parcelamentos/ do site).

Os dados e as guias ficam CIFRADOS no repositório (AES-256-GCM). Cada pessoa da
equipe tem um usuário e uma senha; a senha abre a chave do painel no navegador.
Sem a senha, os arquivos publicados não revelam nada.

Uso:
  python scripts/parcelamentos.py chave-nova --chave CAMINHO.key
  python scripts/parcelamentos.py usuario LOGIN "Nome" --chave CAMINHO.key [--temporaria] [--gestor]
  python scripts/parcelamentos.py remover LOGIN
  python scripts/parcelamentos.py status --store itens.json --chave CAMINHO.key --planilha X.xlsx --saida Y.xlsx
  python scripts/parcelamentos.py cadastros --store itens.json --chave CAMINHO.key [--saida cadastro.json]
  python scripts/parcelamentos.py publicar --planilha Planilha_Parcelamentos.xlsx --chave CAMINHO.key
          [--guias PASTA] [--consulta consulta.json]

--guias: pasta com subpastas por mês e por empresa, ex.: PASTA/12-2026/KELLY MATRIZ/DAE.pdf
--consulta: JSON {"12-2026": {"NOME DA EMPRESA": {"resumo": "...", "alertas": ["rescindido", ...],
            "parcelamentos": [{"orgao": "...", "modalidade": "...", "parcela": "12/60",
            "venc": "2026-12-31", "valor": 350.0, "situacao": "ativo"}]}}}
A chave (.key) NUNCA vai para o repositório: guarde no servidor do escritório.
"""
import argparse, getpass, hashlib, json, os, re, secrets, sys, unicodedata
from datetime import datetime, timezone, timedelta
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

RAIZ = Path(__file__).resolve().parent.parent
PASTA = RAIZ / "painel-d86b8e683c4e5a1b3129"
ACESSOS = PASTA / "acessos.json"
DADOS = PASTA / "dados.json"
ITER = 310_000
BRT = timezone(timedelta(hours=-3))


# ---------- cripto ----------
def kek(senha: str, sal: bytes, it: int = ITER) -> bytes:
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=sal, iterations=it).derive(senha.encode("utf-8"))

def cifrar(chave: bytes, dados: bytes) -> bytes:
    iv = secrets.token_bytes(12)
    return iv + AESGCM(chave).encrypt(iv, dados, None)

def ler_chave(caminho) -> bytes:
    if not caminho:
        caminho = os.environ.get("PARC_CHAVE")
    if not caminho or not Path(caminho).exists():
        sys.exit("Informe a chave do painel com --chave (ou PARC_CHAVE). Crie uma com 'chave-nova'.")
    k = bytes.fromhex(Path(caminho).read_text().strip())
    assert len(k) == 32, "chave inválida"
    return k

def carregar_acessos():
    if ACESSOS.exists():
        return json.loads(ACESSOS.read_text(encoding="utf-8"))
    return {"v": 1, "kdf": "PBKDF2-SHA256", "iter": ITER, "usuarios": {}}

def salvar_json(p: Path, obj):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

def senha_temporaria() -> str:
    pal = ["sol", "rio", "mar", "ipe", "caju", "acai", "ouro", "pena", "lago", "vento", "serra", "trilha",
           "cedro", "brisa", "ponte", "farol", "jambo", "cupu", "bacuri", "tucano", "arara", "boto", "garca", "tatu"]
    return "-".join(secrets.choice(pal) for _ in range(4)) + "-" + str(secrets.randbelow(90) + 10)


# ---------- planilha ----------
def norm(s) -> str:
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", s).strip().upper()

def slug(s) -> str:
    return re.sub(r"[^a-z0-9]+", "-", norm(s).lower()).strip("-")

def orgaos(local: str):
    t = norm(local)
    out = []
    def add(x):
        if x not in out:
            out.append(x)
    if re.search(r"\bSEFA\b|IPVA|PROREFIS", t): add("SEFA-PA")
    if re.search(r"\bS\.? ?N\b\.?|SIMPLES|RELP|PERT", t): add("Simples Nacional")
    if re.search(r"\bMEI\b", t): add("MEI")
    if re.search(r"PGFN|REGULARIZE", t): add("PGFN")
    if re.search(r"PREVI", t): add("Previdenciário")
    if re.search(r"SIMPLIFICADO", t): add("Receita (simplificado)")
    if re.search(r"IRPF", t): add("IRPF")
    if re.search(r"TRIMESTRE", t) and "IRPF" not in t: add("IRPJ/CSLL (quotas)")
    if re.search(r"PREFEITURA|MUNIC", t): add("Municipal")
    return out or ["Outros"]

SENHA_RE = [re.compile(r"\blogin\b\s*[:=]?\s*\S+", re.I), re.compile(r"\bsenha\b\s*[:=]?\s*\S+", re.I),
            re.compile(r"(?<![\w.])@\S+")]

def limpar_obs(obs: str) -> str:
    s = str(obs or "")
    for r in SENHA_RE:
        s = r.sub("", s)
    s = re.sub(r"\s*/\s*$", "", re.sub(r"^\s*/\s*", "", s))
    return re.sub(r"\s{2,}", " ", s).strip(" -/")

def alertas(local: str, obs: str):
    t = norm(f"{local} {obs}")
    a = []
    if "LIQUIDADO" in t: a.append("liquidado")
    if "RESCIND" in t: a.append("rescindido")
    if "DEBITO" in t: a.append("debito_conta")
    if "CERTIFICADO VENCIDO" in t: a.append("certificado_vencido")
    if "FEITO UM NOVO" in t or "FAZER PARCELAMENTO" in t: a.append("novo_parcelamento")
    if "AGUARDAR" in t: a.append("aguardando")
    return a

def nome_resp(r: str) -> str:
    r = str(r or "").strip()
    return {"ROMARIO": "Romário"}.get(norm(r), r.title() if r.isupper() else r) or "Sem responsável"

def ler_planilha(caminho):
    import openpyxl
    wb = openpyxl.load_workbook(caminho, data_only=True)
    meses = {}
    for ws in wb.worksheets:
        if not re.fullmatch(r"\d{2}-\d{4}", ws.title.strip()):
            continue
        linhas, vistos = [], {}
        for row in ws.iter_rows(min_row=2, max_col=5, values_only=True):
            emp, local, resp, status, obs = (list(row) + [None] * 5)[:5]
            if not emp or norm(emp) in ("ADICIONAR", "EMPRESAS"):
                continue
            base = slug(emp)
            vistos[base] = vistos.get(base, 0) + 1
            linhas.append({
                "id": base + (f"-{vistos[base]}" if vistos[base] > 1 else ""),
                "empresa": str(emp).strip(),
                "chave": norm(emp),
                "local": str(local or "").strip(),
                "orgaos": orgaos(local),
                "responsavel": nome_resp(resp),
                "status": "Finalizado" if "LIQUIDADO" in norm(obs) else (str(status or "").strip() or "Pendente"),
                "obs": limpar_obs(obs),
                "alertas": alertas(local, obs),
                "guias": [],
            })
        meses[ws.title.strip()] = {"empresas": linhas}
    return meses


# ---------- comandos ----------
def cmd_chave_nova(a):
    p = Path(a.chave)
    if p.exists():
        sys.exit(f"{p} já existe; não sobrescrevo (trocar a chave exige recadastrar todos os usuários).")
    p.write_text(secrets.token_bytes(32).hex() + "\n")
    print(f"Chave criada em {p}. Guarde no servidor; não publique.")

def cmd_usuario(a):
    k = ler_chave(a.chave)
    login = slug(a.login).replace("-", "")
    senha = senha_temporaria() if a.temporaria else (os.environ.get("PARC_SENHA") or getpass.getpass(f"Senha para {login}: "))
    if len(senha) < 10:
        sys.exit("Use uma senha com pelo menos 10 caracteres.")
    sal = secrets.token_bytes(16)
    ac = carregar_acessos()
    ac["usuarios"][login] = {"nome": a.nome, "gestor": bool(a.gestor), "sal": sal.hex(),
                             "chave": cifrar(kek(senha, sal, ac["iter"]), k).hex()}
    salvar_json(ACESSOS, ac)
    print(f"Usuário '{login}' gravado em {ACESSOS.relative_to(RAIZ)}.")
    if a.temporaria:
        print(f"SENHA_TEMPORARIA {login} {senha}")

def cmd_remover(a):
    ac = carregar_acessos()
    if ac["usuarios"].pop(a.login, None) is None:
        sys.exit("Usuário não encontrado.")
    salvar_json(ACESSOS, ac)
    print(f"'{a.login}' removido. Para bloquear de vez quem já baixou os dados, gere chave nova e republique.")

RX_MES_ARQ = re.compile(r"(?<!\d)(\d{2})[.\-_/](20\d{2})(?!\d)")

def achar_guias(raiz: Path, meses):
    """Aceita três organizações de pasta:
       RAIZ/<Empresa>/FISCAL/PARCELAMENTO/PARCELAMENTO <TIPO>/PARCELAMENTO <TIPO> MM.AAAA[ - ATRASO].pdf  (padrão do escritório)
       RAIZ/<MM-AAAA>/<Empresa>/*.pdf   ou   RAIZ/<Empresa>/Parcelamentos/<MM-AAAA>/*.pdf"""
    for d in sorted(p for p in raiz.iterdir() if p.is_dir()):
        # padrão atual: <Empresa>/PARCELAMENTOS AAAA/<MM-AAAA>/*.pdf (a guia em atraso fica na pasta da sua competência,
        # mas o nome traz o mês da emissão: "PARCELAMENTO <TIPO> 12.2026 - ATRASO ref 11.2026 ...")
        novas = [x for x in d.iterdir() if x.is_dir() and re.fullmatch(r"PARCELAMENTOS \d{4}", x.name, re.I)]
        fp = next((x for x in [d / "FISCAL" / "PARCELAMENTO", d / "FISCAL" / "PARCELAMENTOS"] if x.is_dir()), None)
        if novas or fp:
            por_mes, vistos = {}, set()
            fontes = [pdf for n in sorted(novas) for pdf in sorted(n.rglob("*.pdf"))]
            if fp:
                fontes += sorted(fp.rglob("*.pdf"))   # cópias antigas: entram só se não houver o mesmo arquivo no padrão novo
            for pdf in fontes:
                if pdf.name.upper() in vistos:
                    continue
                m = RX_MES_ARQ.search(pdf.name)
                mes = f"{m.group(1)}-{m.group(2)}" if m else pdf.parent.name
                if mes in meses:
                    vistos.add(pdf.name.upper())
                    por_mes.setdefault(mes, []).append(pdf)
            for mes, pdfs in por_mes.items():
                yield mes, d.name, pdfs
            continue
        if d.name in meses:
            for emp in sorted(p for p in d.iterdir() if p.is_dir()):
                yield d.name, emp.name, sorted(emp.glob("*.pdf"))
        else:
            base = d / "Parcelamentos" if (d / "Parcelamentos").is_dir() else d
            for mesdir in sorted(p for p in base.iterdir() if p.is_dir() and p.name in meses):
                yield mesdir.name, d.name, sorted(mesdir.glob("*.pdf"))

# pasta (razão social) -> nome usado na planilha, quando um não começa pelo outro
APELIDOS = {
    "CLINICA CONCEITO CORREA LTDA": "CLINICA CONCETO",
    "COLOMBO MACEDO LTDA": "COLOMBO E MACEDO",
    "G7 COMERCIO E SERVICOS DE INFORMATICA E CELULARES LTDA": "G7",
    "MERCADO PEG PAG POUCO LTDA": "MERCADO PEGUE PAGUE POUCO",
    "WEENDES L DA SILVA GRAFICA E COMUNICACAO VISUAL LTDA": "WEENDES L. DA SILVA COMUNICAÇÃO VISUAL LTDA",
    "MANUTENCAO AUTOMOTIVA GAMMA LTDA": "MANUTENÇÃO A. GAMMA",
    "M R M CONSTRUCOES LTDA": "M R M CONTRUÇÕES",
    "SUPERMERCADO BEM BARATO LTDA": "SUP. BEM BARATO",
    "K O DOS SANTOS E SILVA LTDA": "K. O.",
    "E S DO ESPIRITO SANTO LTDA": "E S ESPIRITO SANTO",
    "MARABA FABRICACAO DE GESSO LTDA": "MARABA FABRICACAO DE GESSO",
}

def achar_empresa(empresas, pasta):
    """Casa a pasta da empresa (razão social) com o nome da planilha: igual, ou o nome da planilha no começo da razão social."""
    limpa = lambda x: re.sub(r"\s+", " ", re.sub(r"[^A-Z0-9 ]", "", re.sub(r"\(.*?\)", "", norm(x)))).strip()
    alvo = limpa(APELIDOS.get(limpa(pasta), pasta))
    for e in empresas:
        if limpa(e["empresa"]) == alvo:
            return e
    cands = [e for e in empresas if len(limpa(e["empresa"])) >= 5 and alvo.startswith(limpa(e["empresa"]))]
    return max(cands, key=lambda e: len(limpa(e["empresa"])), default=None)

def info_guia(nome: str, mes: str) -> dict:
    """Lê do nome do arquivo: órgão, vencimento e se é parcela em atraso.
       Padrão da rotina: "<ÓRGÃO> - parcela <n> - venc <dd-mm-aaaa>[ - ATRASO].pdf"."""
    t = norm(nome)
    info = {"orgao": nome.split(" - ")[0].strip() if " - " in nome else ""}
    mo = re.match(r"PARCELAMENTO\s+(.+?)\s+\d{2}[.\-_]\d{4}", nome, re.I)
    if mo:
        o = mo.group(1).strip().upper()
        info["orgao"] = {"SN": "Simples Nacional", "MEI": "MEI", "RELP": "RELP (Simples)", "PGFN": "PGFN", "SEFA": "SEFA",
                         "SIMPLIFICADO": "Simplificado (RFB)", "PERT": "PERT"}.get(o, o.title())
    m = re.search(r"(\d{2})[-.](\d{2})[-.](\d{4})", nome)
    atraso = "ATRASO" in t or "VENCID" in t
    if m:
        info["venc"] = f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
        mm, aa = mes.split("-")
        if (int(m.group(3)), int(m.group(2))) < (int(aa), int(mm)):
            atraso = True
    info["tipo"] = "atraso" if atraso else "mes"
    return info

def cmd_publicar(a):
    k = ler_chave(a.chave)
    meses = ler_planilha(a.planilha)
    consulta = json.loads(Path(a.consulta).read_text(encoding="utf-8")) if a.consulta else {}
    for mes, por_emp in consulta.items():
        idx = {}
        for e in meses.get(mes, {}).get("empresas", []):
            idx.setdefault(e["chave"], []).append(e)   # a mesma empresa pode ter mais de uma linha na planilha
        for nome, c in por_emp.items():
            for e in idx.get(norm(nome), []):
                e["consulta"] = c
                e["alertas"] = sorted(set(e["alertas"]) | set(c.get("alertas", [])))
    if a.guias:
        for mes, empnome, pdfs in achar_guias(Path(a.guias), meses):
            e = achar_empresa(meses[mes]["empresas"], empnome)
            if not e:
                print(f"aviso: pasta sem empresa na planilha: {mes}/{empnome}")
                continue
            destino = PASTA / "guias" / mes
            destino.mkdir(parents=True, exist_ok=True)
            for pdf in pdfs:
                b = pdf.read_bytes()
                nomearq = hashlib.sha256(k + mes.encode() + e["id"].encode() + pdf.name.encode()).hexdigest()[:20] + ".bin"
                (destino / nomearq).write_bytes(cifrar(k, b))
                e["guias"].append({"arquivo": f"guias/{mes}/{nomearq}", "nome": pdf.name, "bytes": len(b), **info_guia(pdf.name, mes)})
            if e["guias"] and e["status"] == "Pendente":
                e["status"] = "Baixado"   # guia salva na pasta = parcelamento baixado
    agora = datetime.now(BRT)
    payload = {"atualizado": agora.strftime("%d/%m/%Y %H:%M"), "meses": meses}
    salvar_json(DADOS, {"v": 1, "c": cifrar(k, json.dumps(payload, ensure_ascii=False).encode("utf-8")).hex()})
    tot = sum(len(m["empresas"]) for m in meses.values())
    print(f"Publicado: {len(meses)} meses, {tot} linhas -> {DADOS.relative_to(RAIZ)}")

TIPOS = {"pgfn": "PGFN", "rfb": "Receita Federal", "esp": "Especiais", "sn": "Simples Nacional", "mei": "MEI",
         "prev": "Previdenciário", "sefa": "SEFA", "irpf": "IRPF", "quotas": "IRPJ/CSLL", "mun": "Municipal"}
RXID = re.compile(r"^2000-01-01-(pe|pu)-([0-9a-f]{6})-(\d{2})-([0-9a-f]+)$")

def ler_cadastros(itens: dict, k: bytes):
    """Empresas cadastradas no painel (armazenamento compartilhado do site), última versão de cada uma."""
    import zlib
    grupos = {}
    for i, v in itens.items():
        m = RXID.match(i)
        if not m or m.group(1) != "pe" or not (isinstance(v, dict) and v.get("cliente") is True):
            continue
        grupos.setdefault(m.group(2), []).append((int(m.group(3)), m.group(4)))
    vers = {}
    for partes in grupos.values():
        partes.sort()
        if [n for n, _ in partes] != list(range(len(partes))):
            continue
        b = bytes.fromhex("".join(h for _, h in partes))
        try:
            e = json.loads(zlib.decompress(AESGCM(k).decrypt(b[:12], b[12:], None), -15))
        except Exception:
            continue
        if e["e"] not in vers or e["t"] > vers[e["e"]]["t"]:
            vers[e["e"]] = e
    return sorted(vers.values(), key=lambda e: norm(e["f"]))

RXST = re.compile(r"^2000-01-01-ps-([0-9a-f]{16})-(en|fi|ba|av|pe)-([0-9a-f]+)$")
C2ST = {"en": "Enviado", "fi": "Finalizado", "ba": "Baixado", "av": "Avisado", "pe": None}

def cmd_status(a):
    """Leva para a planilha os status marcados no painel (o mais recente de cada empresa e mês)."""
    import hmac, openpyxl
    k = ler_chave(a.chave)
    j = json.loads(Path(a.store).read_text(encoding="utf-8")); itens = j.get("itens", j)
    ult = {}
    for i, v in itens.items():
        m = RXST.match(i)
        if m and isinstance(v, dict) and v.get("cliente") is True:
            ts = int(m.group(3), 16)
            if m.group(1) not in ult or ts > ult[m.group(1)][0]:
                ult[m.group(1)] = (ts, C2ST[m.group(2)])
    meses = ler_planilha(a.planilha)
    wb = openpyxl.load_workbook(a.planilha)
    n = 0
    for mes, md in meses.items():
        ws = wb[mes]
        linhas = [r for r in range(2, ws.max_row + 1) if ws.cell(r, 1).value and norm(ws.cell(r, 1).value) not in ("ADICIONAR", "EMPRESAS")]
        for r, e in zip(linhas, md["empresas"]):
            h = hmac.new(k, f"{mes}|{e['id']}".encode(), hashlib.sha256).hexdigest()[:16]
            if h in ult:
                ws.cell(r, 4).value = ult[h][1]; n += 1
    wb.save(a.saida)
    print(f"{n} status aplicados -> {a.saida}")

def cmd_cadastros(a):
    k = ler_chave(a.chave)
    j = json.loads(Path(a.store).read_text(encoding="utf-8"))
    emp = ler_cadastros(j.get("itens", j), k)
    for e in emp:
        print(f'{e["f"][:30]:30} {e["c"]:>14}  IE {e.get("ie") or "-":>10}  dia {e["d"]:>2}  {e["s"][:10]:10} '
              f'{"ATIVA " if e.get("a") else "inativa"} {", ".join(TIPOS.get(t, t) for t in e.get("tp", []))}')
    if a.saida:
        salvar_json(Path(a.saida), emp)
    print(f"{len(emp)} empresas cadastradas.")

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("chave-nova"); p.add_argument("--chave", required=True); p.set_defaults(f=cmd_chave_nova)
    p = sp.add_parser("usuario"); p.add_argument("login"); p.add_argument("nome"); p.add_argument("--chave")
    p.add_argument("--temporaria", action="store_true"); p.add_argument("--gestor", action="store_true"); p.set_defaults(f=cmd_usuario)
    p = sp.add_parser("remover"); p.add_argument("login"); p.set_defaults(f=cmd_remover)
    p = sp.add_parser("status"); p.add_argument("--store", required=True); p.add_argument("--chave")
    p.add_argument("--planilha", required=True); p.add_argument("--saida", required=True); p.set_defaults(f=cmd_status)
    p = sp.add_parser("cadastros"); p.add_argument("--store", required=True); p.add_argument("--chave"); p.add_argument("--saida")
    p.set_defaults(f=cmd_cadastros)
    p = sp.add_parser("publicar"); p.add_argument("--planilha", required=True); p.add_argument("--chave")
    p.add_argument("--guias"); p.add_argument("--consulta"); p.set_defaults(f=cmd_publicar)
    a = ap.parse_args(); a.f(a)

if __name__ == "__main__":
    main()
