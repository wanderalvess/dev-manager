# 0009 — Documentação do código vem do OpenWiki da esteira

- **Data:** 2026-12-18
- **Estado:** implementado (aviso e botão em **Documentação → Gerar do código**, `POST /api/knowledge-base/detect-openwiki`).
  Testado com pastas montadas conforme o README do OpenWiki, não com uma pasta gerada pela esteira real. Na
  primeira pasta real, conferir os nomes dos arquivos, o front matter das páginas e se `log.md`/`INSTRUCTIONS.md`
  continuam sendo os únicos arquivos da raiz que não são documentação.

## Problema

A Engenharia passou a gerar no CI, na raiz de cada repositório, a pasta `openwiki/`
([langchain-ai/openwiki](https://github.com/langchain-ai/openwiki)): documentação técnica mantida por IA, com
estrutura, regras de negócio e dependências, atualizada de forma incremental a cada build. O Hub tinha o próprio
mapeamento (controllers Spring por análise estática, e as skills `map-java-project`/`map-delphi-project` sugeridas
quando não há IA). Manter os dois mapeamentos do mesmo código duplica trabalho e tokens, e as duas versões divergem.

## Decisão

- **O Hub consome a pasta `openwiki/`, não mapeia o código quando ela existe.** Ao escolher um projeto em *Gerar do
  código*, o Hub procura `<projeto>/openwiki/index.md`. Se achar, mostra um aviso (quantas páginas e de quando são os
  arquivos) e o botão **Usar documentação do OpenWiki**, que passa a pasta pelo mesmo `scanFolder` da importação de
  Markdown pronto: revisão, publicação no prompt-hub, importação na base e Vínculos com o TDN não mudam.
- **O que é uma pasta do OpenWiki:** chamar-se `openwiki` e ter `index.md`. Sem o `index.md`, é tratada como pasta comum.
- **O que entra:** as páginas `.md`. Ficam de fora `log.md` e `INSTRUCTIONS.md` da raiz (histórico das execuções e o
  pedido do time ao gerador) e tudo que começa com ponto (`.claims/`, `.page-manifest.json`, `.run.json`,
  `.last-update.json`), como já era na importação de pasta.
- **Módulo = nome do repositório** (a pasta acima de `openwiki/`); senão todo repositório cairia no módulo `openwiki`.
- **Data mostrada:** a de modificação do `.last-update.json` (o OpenWiki o grava a cada verificação) ou, sem ele, a do
  `index.md`. É a data dos arquivos na máquina, não a do build: depois de um `git pull` vale a hora do pull.
- **Cópia no prompt-hub, não leitura direta do repositório.** É a cópia que alimenta `kb_search`, `kb_ask_context`,
  Vínculos e Divergências. A próxima importação sobrescreve o que foi editado na revisão; por isso a tela avisa ao
  editar uma página do OpenWiki e manda corrigir na origem (`openwiki/INSTRUCTIONS.md`, do time do repositório).
- **Plano B continua:** *Mapear projeto* (Spring) e as skills valem para repositórios que ainda não têm a pasta
  (a esteira não chegou, Delphi legado). Com a pasta, o botão fica secundário e a sugestão das skills some.

## Fora desta decisão

- **MCP do próprio OpenWiki** (`openwiki_search`, `openwiki_read`): faz mais sentido instalado no Claude/Copilot de cada
  dev, direto no repositório. Dentro do Hub, a documentação importada já chega à LYNN pelo `kb_search`.
- **`openwiki visualize`**: não é chamado pelo Hub. Ele carrega bibliotecas de uma CDN pública e não abre sem internet.
- **Gerar o OpenWiki pelo Hub**: a geração é da esteira; o Hub não roda `openwiki --init/--update`.

## Consequências

- O que o Hub mantém de documentação passa a ser o que o código não diz: decisões de produto, "como resolver" de erros,
  operação do WinThor e o vínculo com o TDN.
- O OpenWiki reescreve o bloco entre `<!-- OPENWIKI:START -->` e `<!-- OPENWIKI:END -->` no `AGENTS.md` (e no
  `CLAUDE.md`, se existir) dos repositórios onde roda. Se a esteira chegar a este repositório, esse bloco aparece no
  diff do `AGENTS.md`; o resto do arquivo não muda.
