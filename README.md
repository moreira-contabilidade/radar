# Radar da Reforma Tributária · Moreira Contabilidade

Site: https://moreira-contabilidade.github.io/radar

Atualizações da Reforma Tributária e do setor fiscal, somente de fontes oficiais, com comunicados e posts no padrão Moreira. Os dados ficam em `data.json` e são atualizados diariamente.

## Acessos dos clientes (senha só na página do cliente)

- No site da equipe, aba **🔑 Acessos**: cadastro com empresa e usuário. O sistema gera uma senha temporária e o cliente cria a própria senha no primeiro acesso.
- Os registros ficam no mesmo armazenamento do quadradinho "Cliente vê esta notícia" (endereço em `vis-config.json`), sem senhas em texto aberto (PBKDF2) e com os dados do cliente cifrados.
- `acessos.js` faz a tela de entrada da página do cliente. A página do cliente só abre para quem tem acesso e já criou a própria senha (a prévia dentro do site da equipe continua aberta). O site da equipe não pede senha.

## Parcelamentos da equipe (com senha)

Página: https://moreira-contabilidade.github.io/radar/parcelamentos/

- Painel da conferência mensal de parcelamentos por setor (responsável), órgão, status e alertas, com as guias em PDF para baixar.
- `parcelamentos/dados.json` e `parcelamentos/guias/*.bin` ficam **cifrados** (AES-256-GCM). O repositório é público, mas sem uma senha da equipe esses arquivos não revelam nada.
- Cada pessoa tem usuário e senha próprios em `parcelamentos/acessos.json` (PBKDF2-SHA256, 310 mil iterações). O arquivo não guarda senhas, só a chave do painel trancada com a senha de cada um.
- **Administrador**: criado em `parcelamentos/equipe.html` com o arquivo `.key` (marcar "Administrador") e publicado no `acessos.json`. Ele vê a aba **Equipe** no painel e cadastra as outras pessoas ali, sem precisar do arquivo.
- **Empresas**: aba **Empresas** do painel (nome, razão social, CNPJ/CPF, IE, RENAVAM, setor, dia da solicitação até 25 e tipos de parcelamento). Os cadastros e os usuários da equipe ficam no mesmo armazenamento do quadradinho "Cliente vê esta notícia" (ids `2000-01-01-pe-…` e `2000-01-01-pu-…`); as empresas vão cifradas com a chave do painel.
- Ler as empresas cadastradas na rotina: `python scripts/parcelamentos.py cadastros --store itens.json --chave CHAVE.key --saida cadastro.json` (itens.json = resposta do endereço em `vis-config.json`).
- Atualização mensal: `python scripts/parcelamentos.py publicar --planilha Planilha_Parcelamentos.xlsx --chave CHAVE.key --guias PASTA_DAS_GUIAS --consulta consulta.json`.
- A chave `.key` **nunca** vai para o repositório (`.gitignore` bloqueia `*.key`).
