# Conectar o assistente de IA ao Hub com um clique

- **Issue:** a criar
- **Estado:** Entregue; falta validar no VS Code e no IntelliJ reais com o instalador novo
- **Autor:** @wanderalvess
- **Módulos:** Configurações, MCP, Banco de Dados
- **Decisões relacionadas:** nenhuma

## Problema

Para o Copilot ou o Claude usar as ferramentas do Hub, a pessoa copia um JSON da Ajuda, ajusta o caminho e descobre em qual
arquivo colar. O exemplo da Ajuda usava `npx tsx` com o código-fonte, que demora e depende do repositório. Numa máquina,
o VS Code abriu um prompt interativo ao usar `cmd /c`.

## Escopo

**Entra:**

- Cartão **Conectar ao assistente** em Configurações › Integrações & Tokens, para VS Code, VS Code Insiders, IntelliJ (GitHub
  Copilot) e Claude Code. Só aparecem os encontrados na máquina.
- Teste do servidor antes de gravar, cópia do arquivo anterior e aviso de registro repetido.
- Opção de somente leitura (`HUB_MCP_MODE=readonly`).
- Correção do salvar conexão de banco, achada no mesmo atendimento (ver o changelog).

**Não entra:**

- MCP hospedado na internet: as ferramentas agem na máquina da pessoa e em bancos da rede interna.
- Arquivos de projeto (`.vscode/mcp.json`, `.mcp.json`): são do repositório de cada um.
- JetBrains AI Assistant, Cursor e Antigravity: continuam pelo passo a passo da Ajuda.

## Como vai funcionar

A pessoa clica em **Conectar**. O Hub inicia o servidor com o mesmo comando que vai gravar e conta as ferramentas. Se não
responder, nada é gravado. Depois grava só o trecho `hub-manager` e diz o que fazer no programa. Se já houver um
`hub-manager` diferente, pede confirmação. Arquivo com erro de JSON não é tocado.

O registro chama o `Hub Manager.exe` com `ELECTRON_RUN_AS_NODE=1`, sem `cmd`. No Claude Code quem grava é o comando
`claude mcp`, porque o programa reescreve o próprio arquivo o tempo todo.

## Critérios de aceite

- [ ] Dado um `mcp.json` com comentários e outros servidores, quando conecto, então só o `hub-manager` muda e existe um `mcp.json.hub-backup`.
- [ ] Dado um servidor que não sobe, quando conecto, então o arquivo não muda e a tela diz o motivo.
- [ ] Dada a versão portátil, quando abro o cartão, então ele explica que precisa do Setup.
- [ ] Dado o `config.json` ocupado por outro programa, quando salvo uma conexão e a gravação falha, então o formulário fica aberto com o erro.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Dependência nova | `jsonc-parser` (MIT, sem dependências): edita JSON com comentários sem reescrever o arquivo |
| Modo Web/Docker e MCP | não se aplica: só o app desktop grava na máquina do assistente |
| Segurança (comando, caminho) | a tela envia só o id do assistente; caminhos e comando saem do próprio Hub, sem shell |
| Sistemas externos em que grava | `mcp.json` do VS Code e do Copilot no IntelliJ; configuração do Claude Code, pelo comando dele |
| Métrica de uso e Central de Ajuda | sem métrica (configuração feita uma vez); Ajuda atualizada nas perguntas do MCP |

## Entregas

1. Um PR com o cartão, a correção do salvar e a Ajuda.

## Validação

Testes automáticos cobrem a edição dos arquivos, a falha do teste, a cópia, o Claude Code simulado e a nova tentativa de
gravação. Falta conferir, com o instalador novo, se o VS Code e o IntelliJ carregam as ferramentas.
