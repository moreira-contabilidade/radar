#!/usr/bin/env python3
"""Publica os acessos dos clientes (cadastro feito na página "Acessos dos Clientes" do Claude)
no arquivo acessos.json do site. Só vão para o site códigos embaralhados: nada de nome,
empresa ou senha em texto aberto.

Uso: python3 scripts/sincronizar_acessos.py <pasta_com_os_docs_exportados>
     (a pasta é o out_dir de um ArtifactData list da coleção "acessos")
Imprime um JSON com: mudou (o acessos.json mudou), total, e "atualizar": lista de
{id, version, data} para gravar de volta no banco (publicado_em e, se houver, a senha
pendente já convertida em código).
"""
import glob, hashlib, json, os, re, secrets, sys, unicodedata
from datetime import datetime, timezone

ITER = 100000
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'acessos.json')

def limpa(s): return re.sub(r'\s+', ' ', str(s or '')).strip()[:120]
def norm(s):
    t = unicodedata.normalize('NFD', limpa(s))
    t = ''.join(c for c in t if not ('̀' <= c <= 'ͯ')).lower()
    return re.sub(r'[^a-z0-9]+', ' ', t).strip()
def chave(e, n): return hashlib.sha256(('radar|' + norm(e) + '|' + norm(n)).encode()).hexdigest()
def resumo(senha, sal): return hashlib.pbkdf2_hmac('sha256', senha.encode(), sal.encode(), ITER).hex()

def ler(pasta):
    docs = []
    for f in sorted(glob.glob(os.path.join(pasta, '**', '*.json'), recursive=True)):
        o = json.load(open(f, encoding='utf-8'))
        d = o.get('data') if isinstance(o.get('data'), dict) else o
        docs.append({'id': o.get('id') or os.path.splitext(os.path.basename(f))[0], 'version': o.get('version'), 'd': d})
    return docs

def main():
    pasta = sys.argv[1]
    agora = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
    usuarios, atualizar = [], []
    for doc in ler(pasta):
        d, mud = doc['d'], {}
        k = d.get('k') or chave(d.get('empresa'), d.get('nome'))
        if not d.get('k'): mud['k'] = k
        if d.get('pendente'):
            sal = secrets.token_hex(16)
            mud.update({'s': sal, 'h': resumo(str(d['pendente']).upper().replace(' ', ''), sal), 'pendente': {'__delete__': True}})
        s, h = mud.get('s', d.get('s')), mud.get('h', d.get('h'))
        if d.get('ativo') is not False and s and h:
            usuarios.append({'k': k, 's': s, 'h': h})
        if mud or not d.get('publicado_em') or str(d.get('publicado_em')) < str(d.get('atualizado_em') or ''):
            mud['publicado_em'] = agora
            atualizar.append({'id': doc['id'], 'version': doc['version'], 'data': mud})
    usuarios.sort(key=lambda u: u['k'])
    novo = json.dumps({'versao': 1, 'usuarios': usuarios}, ensure_ascii=False, indent=1) + '\n'
    antigo = open(SAIDA, encoding='utf-8').read() if os.path.exists(SAIDA) else ''
    if novo != antigo:
        open(SAIDA, 'w', encoding='utf-8').write(novo)
    print(json.dumps({'mudou': novo != antigo, 'total': len(usuarios), 'atualizar': atualizar}, ensure_ascii=False))

if __name__ == '__main__':
    main()
