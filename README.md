# Radar da Reforma Tributária · Moreira Contabilidade

Site: https://moreira-contabilidade.github.io/radar

Atualizações da Reforma Tributária e do setor fiscal, somente de fontes oficiais, com comunicados e posts no padrão Moreira. Os dados ficam em `data.json` e são atualizados diariamente.

## Acessos dos clientes (senha só na página do cliente)

- No site da equipe, aba **🔑 Acessos**: cadastro com empresa e usuário. O sistema gera uma senha temporária e o cliente cria a própria senha no primeiro acesso.
- Os registros ficam no mesmo armazenamento do quadradinho "Cliente vê esta notícia" (endereço em `vis-config.json`), sem senhas em texto aberto (PBKDF2) e com os dados do cliente cifrados.
- `acessos.js` faz a tela de entrada da página do cliente. A página do cliente só abre para quem tem acesso e já criou a própria senha (a prévia dentro do site da equipe continua aberta). O site da equipe não pede senha.

## Parcelamentos da equipe (com senha)

Painel interno da equipe. O endereço não é divulgado aqui nem tem link no site; a equipe recebe o link direto.
Os dados e as guias ficam cifrados (AES-256-GCM) e só abrem com o usuário e a senha de cada pessoa.
Atualização mensal: `python scripts/parcelamentos.py publicar --planilha ... --chave CHAVE.key --guias PASTA_DOS_CLIENTES`.
A chave `.key` nunca vai para o repositório.
