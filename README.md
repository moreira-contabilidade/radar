# Radar da Reforma Tributária · Moreira Contabilidade

Site: https://moreira-contabilidade.github.io/radar

Atualizações da Reforma Tributária e do setor fiscal, somente de fontes oficiais, com comunicados e posts no padrão Moreira. Os dados ficam em `data.json` e são atualizados diariamente.

## Acessos dos clientes (senha na página do cliente)

- O cadastro é feito pela equipe na página **Acessos dos Clientes** do Claude (https://claude.ai/artifact/Jg7FU9u5sKCyZNRibk4eFw): empresa, usuário e senha gerada na hora.
- A tarefa agendada "Radar · liberar acessos dos clientes" roda a cada hora: lê o cadastro e roda `scripts/sincronizar_acessos.py`, que grava `acessos.json` (só códigos embaralhados: SHA-256 de empresa+usuário e PBKDF2 da senha).
- `acessos.js` mostra a tela de entrada da página do cliente. Enquanto `acessos.json` não tiver nenhum usuário, a página continua aberta.
