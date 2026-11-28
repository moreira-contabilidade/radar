#!/usr/bin/env python3
"""Gera os arquivos de agenda (.ics) que os clientes assinam no Google Agenda / iPhone.

Uso: python3 scripts/gerar_agenda.py   (rodar na pasta do site, depois de atualizar
data.json e prazos_base.json). Cria:
  agenda-fiscal.ics            prazos fiscais
  agenda-dp.ics                prazos de DP + feriados nacionais e do Pará
  agenda-dp-<cidade>.ics       idem + feriados municipais da cidade
"""
import json, os, re, unicodedata
from datetime import date, datetime, timedelta, timezone

AQUI = os.getcwd()
CIDADES = ["Marabá", "Parauapebas", "Castanhal", "Xinguara", "Itupiranga"]
SITE = "https://moreira-contabilidade.github.io/radar/cliente.html"


def slug(t):
    t = unicodedata.normalize("NFD", t).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")


def carregar():
    d = json.load(open(os.path.join(AQUI, "data.json"), encoding="utf-8"))
    try:
        b = json.load(open(os.path.join(AQUI, "prazos_base.json"), encoding="utf-8"))
        b = b if isinstance(b, list) else b.get("prazos", [])
    except FileNotFoundError:
        b = []
    ps = d.get("prazos", [])
    ids = {p.get("id") for p in ps}
    chave = lambda p: p["data"] + "|" + str(p.get("titulo", "")).lower()[:22]
    ks = {chave(p) for p in ps if p.get("data")}
    todos = ps + [x for x in b if x.get("id") not in ids and chave(x) not in ks]
    return [p for p in todos if p.get("data")]


def area(p):
    if p.get("area"):
        return p["area"]
    if p.get("tipo") in ("trabalhista", "feriado"):
        return "dp"
    t = str(p.get("titulo", ""))
    if re.search(r"FGTS|eSocial|13º|sal[aá]rio|f[eé]rias|jornada|escala", t, re.I):
        return "dp"
    return "fiscal"


def esc(t):
    t = str(t or "").replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
    return t.replace("\r", "").replace("\n", "\\n")


def dobrar(linha):
    b = linha.encode("utf-8")
    if len(b) <= 74:
        return linha
    partes, atual = [], ""
    for ch in linha:
        if len((atual + ch).encode("utf-8")) > 73:
            partes.append(atual)
            atual = " " + ch
        else:
            atual += ch
    partes.append(atual)
    return "\r\n".join(partes)


def evento(p, agora):
    d0 = date.fromisoformat(p["data"])
    d1 = d0 + timedelta(days=1)
    fer = p.get("tipo") == "feriado"
    titulo = p.get("titulo", "")
    if fer and p.get("cidade") and p["cidade"] not in titulo:
        titulo += " (" + p["cidade"] + ")"
    resumo = ("🎉 " if fer else "📌 ") + titulo
    desc = (p.get("detalhe") or "")
    if p.get("fonte_url"):
        desc += "\n\nFonte oficial: " + (p.get("fonte_nome") or "") + " " + p["fonte_url"]
    desc += "\n\nMoreira Contabilidade · (94) 99119-8085 · " + SITE
    uid = (p.get("id") or (p["data"] + "-" + slug(titulo)[:40])) + "@radar.moreiracontabilidade"
    linhas = [
        "BEGIN:VEVENT",
        "UID:" + uid,
        "DTSTAMP:" + agora,
        "DTSTART;VALUE=DATE:" + d0.strftime("%Y%m%d"),
        "DTEND;VALUE=DATE:" + d1.strftime("%Y%m%d"),
        "SUMMARY:" + esc(resumo),
        "DESCRIPTION:" + esc(desc),
        "TRANSP:TRANSPARENT",
    ]
    if p.get("fonte_url"):
        linhas.append("URL:" + p["fonte_url"])
    if not fer:
        linhas += ["BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + esc("Vence amanhã: " + titulo),
                   "TRIGGER:-PT15H", "END:VALARM"]
    linhas.append("END:VEVENT")
    return linhas


def gravar(nome, titulo_cal, eventos, agora):
    linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Moreira Contabilidade//Radar//PT-BR",
              "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:" + esc(titulo_cal),
              "X-WR-TIMEZONE:America/Belem",
              "X-WR-CALDESC:" + esc("Prazos e datas importantes enviados pela Moreira Contabilidade. Atualiza sozinho."),
              "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H"]
    for p in eventos:
        linhas += evento(p, agora)
    linhas.append("END:VCALENDAR")
    with open(os.path.join(AQUI, nome), "w", encoding="utf-8", newline="") as f:
        f.write("\r\n".join(dobrar(l) for l in linhas) + "\r\n")
    return len(eventos)


def main():
    agora = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    corte = (date.today() - timedelta(days=45)).isoformat()
    ps = sorted([p for p in carregar() if p["data"] >= corte], key=lambda p: p["data"])
    vistos, unicos = set(), []
    for p in ps:
        k = p.get("id") or p["data"] + p.get("titulo", "")
        if k in vistos:
            continue
        vistos.add(k)
        unicos.append(p)
    fiscal = [p for p in unicos if area(p) == "fiscal"]
    dp_base = [p for p in unicos if area(p) == "dp" and not p.get("cidade")]
    r = {"agenda-fiscal.ics": gravar("agenda-fiscal.ics", "Moreira · Prazos Fiscais", fiscal, agora),
         "agenda-dp.ics": gravar("agenda-dp.ics", "Moreira · Departamento Pessoal", dp_base, agora)}
    for c in CIDADES:
        ev = sorted(dp_base + [p for p in unicos if p.get("cidade") == c], key=lambda p: p["data"])
        nome = "agenda-dp-" + slug(c) + ".ics"
        r[nome] = gravar(nome, "Moreira · DP e feriados de " + c, ev, agora)
    print(json.dumps(r, ensure_ascii=False))


if __name__ == "__main__":
    main()
