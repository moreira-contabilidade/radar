# Radar da Reforma Tributária · Moreira Contabilidade

Site: https://moreira-contabilidade.github.io/radar

Atualizações da Reforma Tributária e do setor fiscal, somente de fontes oficiais, com comunicados e posts no padrão Moreira. Os dados ficam em `data.json` e são atualizados diariamente.

## Acessos dos clientes (senha na página do cliente)

- `acessos.js`: tela de entrada da página do cliente (empresa, nome e senha, com troca da senha temporária no 1º acesso) e painel **🔑 Acessos dos clientes** no site da equipe.
- `apps-script/acessos.gs`: servidor (Google Apps Script numa planilha da Moreira). O passo a passo de instalação está no topo do arquivo.
- `acessos-config.json`: endereço `/exec` do Apps Script. Enquanto estiver vazio, a página do cliente continua aberta sem senha.
