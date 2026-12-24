# Guia de contribuição

Este guia é para quem vai desenvolver no Hub Manager (`dev-manager`): como preparar a máquina, como o código
é organizado, quais padrões seguir, como escrever commits, abrir PR, gerar versão e publicar release.

Leitura complementar, na ordem:

| Documento | O que tem |
| :--- | :--- |
| [README.md](README.md) | O que o produto faz, instalação para usuários, build do instalador em detalhe |
| [docs/PROCESSO.md](docs/PROCESSO.md) | Da ideia ao merge: quando precisa de spec, quem decide, como trabalhar em paralelo |
| [docs/MODULOS.md](docs/MODULOS.md) | Os módulos, onde ficam e quem responde por cada um |
| [AGENTS.md](AGENTS.md) | Arquitetura e decisões técnicas a fundo (vale para pessoas e para assistentes de IA) |
| [docs/RELEASE.md](docs/RELEASE.md) | Passo a passo de versão e release, com os comandos |
| [docs/decisions/](docs/decisions/README.md) | Registro de decisões de produto e arquitetura (uma por arquivo) |
| [DOCKER.md](DOCKER.md) | Modo Web/Docker (servidor headless) |
| [docs/MCP_TOOLS.md](docs/MCP_TOOLS.md) | Catálogo das tools do servidor MCP |

Se este guia e o `AGENTS.md` discordarem, o `AGENTS.md` vale e este guia deve ser corrigido no mesmo PR.

---

## 1. Preparar o ambiente

### Requisitos

- **Windows 10 ou 11, 64-bit.** O app e o instalador são só Windows (serviços do Windows, WSL, `sc.exe`).
  Dá para rodar testes, lint e typecheck em Linux/macOS (o CI roda em Ubuntu), mas não o app completo.
- **Node.js 22** (o CI e o release usam 22; mínimo 22.12). Recomendado 22.15+ se você estiver atrás de proxy
  com inspeção SSL (ver [Build atrás de proxy](README.md#build-atrás-de-proxy-corporativo-tls-e-mirrors)).
- **Git** no PATH e, para publicar release, o **GitHub CLI** (`gh`) autenticado.
- Opcional, conforme o módulo que você vai mexer: Docker/WSL, Java + Apache Karaf, Oracle Instant Client.

### Primeira vez

```powershell
git clone https://github.com/wanderalvess/dev-manager.git
cd dev-manager
npm ci --onnxruntime-node-install-cuda=skip
```

O `--onnxruntime-node-install-cuda=skip` evita que o `onnxruntime-node` tente baixar o binário CUDA (dá 404 e o
app não usa GPU). Use `npm ci`, não `npm install`, para não alterar o `package-lock.json` sem querer.

### Rodar

| Comando | O que sobe |
| :--- | :--- |
| `npm run dev` | App Electron com hot-reload (Vite na porta 5173) |
| `npm run server` | Servidor Express + WebSocket headless (porta 3000), o mesmo do modo Docker |
| `npm run mcp` | Servidor MCP via stdio, direto do código-fonte |
| `docker compose up -d` | Painel web em contêiner (ver [DOCKER.md](DOCKER.md) e [.env.example](.env.example)) |

A configuração do usuário (`config.json`, `.secrets.key`, métricas) fica em `%APPDATA%\dev-manager`. Para testar
sem mexer na sua configuração real, aponte `CONFIG_DIR` para uma pasta vazia ao subir o `server`.

### Todos os scripts

| Script | Para que serve |
| :--- | :--- |
| `npm run lint` | ESLint em todo o projeto |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest (`vitest run`) |
| `npm run build` | `tsc && vite build`: typecheck + bundle. É o que o CI roda por último |
| `npm run changelog:check` | Confere o formato das novidades em `changelog/`. O CI também roda |
| `npm run changelog:release` | Reúne as novidades no `CHANGELOG.md` (só no PR de release) |
| `npm run check:file-size` | Aponta arquivos alterados acima de 300 linhas (só avisa) |
| `npm run build:electron` | Build + instalador NSIS + portátil + pasta `release/` completa |
| `npm run build:portable` | Build + só o portátil |
| `npm run pack` | Build + app desempacotado em `release/win-unpacked` (rápido, para testar o empacotamento) |
| `npm run build:mcp` | Gera o MCP avulso (`release/mcp/`) |
| `npm run release:notes` | Regera `RELEASE_NOTES.md` e `LEIA-ME.txt` a partir do CHANGELOG |
| `npm run release:folder` | Regera os extras da pasta `release/` sem reempacotar |
| `npm run release:publish` | Publica a release no GitHub (usado pelo workflow de release) |
| `npm run smoke:package` | Teste de fumaça do pacote gerado |
| `npm run icons` | Regera os ícones (roda sozinho antes do `build`) |

---

## 2. Como o código está organizado

```
src/
├── main/       # Processo Electron: services/ (regra de negócio), ipc/handlers/, utils/
├── preload/    # contextBridge: a API tipada window.electronAPI
├── renderer/   # React: pages/, components/<módulo>/, hooks/, utils/, services/webBridge/
├── server/     # Express + WebSocket (modo Web/Docker)
├── mcp/        # Servidor MCP (stdio)
└── shared/     # Tipos e lógica pura usados por mais de uma camada
scripts/        # Build, empacotamento e release
docs/           # Decisões, catálogo MCP, planos e manuais
```

A regra central: **Electron, servidor web e MCP são três transportes do mesmo core.** A lógica vive em
`src/main/services/*Service.ts` e os três entry points instanciam os mesmos services. Funcionalidade nova:

1. Implemente no service (novo ou existente), com teste.
2. Exponha no IPC (`main/ipc/handlers/<assunto>Handlers.ts`) + `preload/index.ts`.
3. Exponha no web: rota em `server/` + adaptador em `renderer/src/services/webBridge/<assunto>.ts`
   (o `tsc` falha se faltar método).
4. Se fizer sentido para IA, exponha como tool em `mcp/` e classifique em `mcp/toolSafety.ts`.
5. Tipos que atravessam camadas vão em `src/shared/types.ts`.

Nunca coloque regra de negócio dentro de handler de IPC, rota do server ou tool do MCP. Detalhes (estado em
memória entre processos, streaming no MCP, modo single-tenant) em [AGENTS.md](AGENTS.md#arquitetura-três-transportes-uma-única-camada-de-serviços).

---

## 3. Padrões de código

### Idioma

- Identificadores (variáveis, funções, classes, arquivos de código) em **inglês**.
- Comentários, mensagens de commit, CHANGELOG, textos de UI e documentação em **português do Brasil**.
- Comentário explica o **porquê** que não é óbvio, nunca o "o quê".

### Tamanho e componentização

- **Recomendado: até 300 linhas por arquivo.** Facilita a leitura, a revisão e a análise por assistentes de IA. O CI só
  avisa; divida por assunto, não só para cumprir o número.
- Página é orquestradora: abas, tabelas, barras e painéis vão para subcomponentes em `components/<módulo>/`.
- Cada modal no seu arquivo (`modals/`), partindo de `components/ui/Modal.tsx`.
- Nos arquivos que já passam muito disso (lista no
  [AGENTS.md](AGENTS.md#tamanho-dos-arquivos-e-componentização-recomendado-até-300-linhas)), prefira pôr o que for novo num
  módulo próprio.

### Lógica pura e testes

- Regra de negócio, cálculo, parser e formatação saem do componente/service para `utils/` (ou `src/shared/`)
  como funções puras, e o teste cobre essas funções.
- **Vitest**, teste **ao lado do arquivo** (`foo.ts` + `foo.test.ts`), sem pasta `__tests__`.
- Fixtures com pequenas factories (`makeBundle`, `makeProject`), não mocks pesados.
- Correção de bug vem com o teste que falharia sem ela, sempre que a lógica for testável.
- Teste não pode depender do Windows nem da máquina de quem escreveu: o CI roda em Ubuntu.

### Segurança (prioridade alta)

O app executa comandos (WSL, Docker, Karaf, PowerShell) e chamadas de rede a partir da UI e do MCP.

- Caminho, comando ou URL vindo do usuário passa pelos validadores de `src/main/utils`
  (`isValidIdentifier`, `isSafeLocalPath`, `isSafeKarafCommand`, `isSafeUrl`). Não escreva validação ad hoc.
- Campo novo de senha/token/chave em `shared/types.ts` entra em `encryptSecretsForDisk`,
  `decryptSecretsInPlace`, `sanitizeSecrets` e `preserveExistingSecrets`. Esquecer isso é bug de segurança.
- Tool MCP que altera algo ou executa comando livre entra em `DESTRUCTIVE_TOOLS` (`mcp/toolSafety.ts`).
- Envio ao renderer só por `safeSend`, nunca `webContents.send` direto.
- **O repositório é público**: nada de URL interna, chave, token, nome de cliente ou dado real em código,
  teste, fixture, commit ou issue.

### Sem caminho chumbado

Nenhum caminho de máquina específica (`C:\Users\fulano\...`) no código. Caminho configurável vira campo em
**Configurações** com seletor de pasta; detecção automática procura a partir de `settings.projectsPath`.
Rótulos de UI genéricos e autoexplicativos.

### Interface

- Só tokens semânticos do tema (`bg-card`, `border-border`, `primary`, `foreground`, `muted-foreground`,
  `success`/`warning`/`danger`/`info`). Confira a tela nova no **tema claro e no escuro**.
- Ícones de `lucide-react`. Fontes já empacotadas (Plus Jakarta Sans e JetBrains Mono); nada de CDN.
- Sem `window.confirm`/`alert`: use `requestConfirm`, `showNotice` e `showToast`.
- Erro conhecido mostra **como resolver** (passos, comando ou SQL para copiar), não só o erro cru.

### A Central de Ajuda faz parte da entrega

Funcionalidade visível ao usuário (tela, aba, integração, tool MCP, atalho) só está pronta quando a
**Central de Ajuda** foi atualizada no mesmo PR: Guia dos Módulos, FAQ quando o uso não for óbvio, atalhos e
tour da página. Checklist completo no [AGENTS.md](AGENTS.md#central-de-ajuda-acompanha-cada-funcionalidade-nova).

### Métricas de uso

Automação nova registra uso (só contadores e durações, nunca SQL, caminhos, prompts ou credenciais). Se tem
equivalente manual, entra em `USAGE_BASELINE_DEFINITIONS`. Regras em
[AGENTS.md](AGENTS.md#métricas-de-adoção-e-impacto) e na [decisão 0001](docs/decisions/0001-medir-adocao-e-impacto.md).

### Arquivos de texto

- UTF-8 sem BOM. No Windows, **não** edite arquivos com `Get-Content`/`Set-Content` do PowerShell 5.1 nem
  com escapes `\u`: eles corrompem acentos. Use o editor.
- Após editar objeto literal, `try/catch` ou JSX, releia o entorno: propriedade duplicada ou fechamento órfão
  passa despercebido.

---

## 4. Branches

Antes de criar a branch, veja o [nível da mudança](docs/PROCESSO.md#2-qual-caminho-seguir): a partir do nível 2, a spec é
escrita antes do código e vai no mesmo PR. Ela é um registro e não espera aceite.

- `main` é a única branch de longa duração e está sempre publicável. **Ninguém faz commit direto na `main`**:
  tudo entra por PR.
- Crie a branch a partir da `main` atualizada, com prefixo pelo tipo e nome curto em português, kebab-case:

| Prefixo | Uso | Exemplo |
| :--- | :--- | :--- |
| `feat/` | Funcionalidade nova | `feat/rotinas-pelo-azure` |
| `fix/` | Correção | `fix/instalador-var-sem-uso` |
| `docs/` | Só documentação | `docs/changelog-containers` |
| `refactor/` | Reorganização sem mudar comportamento | `refactor/split-routines-service` |
| `test/` | Só testes | `test/usage-impact` |
| `chore/` | Build, dependências, CI | `chore/bump-electron` |
| `release/` | Fechamento de versão | `release/1.106.0` |

Branches `claude/*` são criadas por sessões de IA; trate como qualquer outra branch de trabalho.

- Para trazer a `main` para a sua branch, `git merge origin/main` (o histórico do projeto usa merge, não rebase
  de branch já publicada). Não faça force-push em branch que outra pessoa usa.

---

## 5. Commits

Seguimos **[Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/)**, em português:

```
<tipo>(<escopo>): <resumo no imperativo ou descritivo, minúsculo, sem ponto final>

<corpo opcional: o que mudou e por quê, em frases curtas>

<rodapé opcional: Refs #123, BREAKING CHANGE: ..., Co-Authored-By: ...>
```

**Tipos**: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `style` (só formatação), `build`, `ci`,
`chore`. Fechamento de versão é `chore(release): X.Y.Z`.

**Escopo**: o módulo afetado, igual ao nome usado no código e no CHANGELOG. Os mais comuns: `rotinas`,
`evidencias`, `instalador`, `mcp`, `ajuda`, `integracao`, `infr`, `karaf`, `db`, `backup`, `docker`, `kb`,
`apm`, `config`, `lint`.

Exemplos reais do histórico:

```
feat(rotinas): baixar rotinas e releases direto do Azure DevOps
fix(instalador): variáveis de fonte dentro das macros das páginas
test(rotinas): isSafePdvDir sem depender do Windows
docs(ajuda): guia do MCP (uso no dia a dia, Hub aberto ou não, e quando não aparecem ferramentas)
chore(release): 1.104.1
```

Regras:

- Um commit, uma intenção. Não misture refatoração grande com correção.
- Cada commit deve passar em `npm run lint`, `npm run typecheck` e `npm test`.
- Mudança que quebra compatibilidade (formato do `config.json`, contrato do JSON de uso, nome de tool MCP,
  rota REST) leva `!` depois do escopo (`feat(mcp)!: ...`) e `BREAKING CHANGE:` no rodapé.
- Commit feito com assistente de IA **mantém o trailer `Co-Authored-By`**: ele alimenta a métrica de
  desenvolvimento com IA (ver decisão 0001).
- Nunca versione `.env`, `.env.codesign`, `certs/*.pfx`, `config.json`, dumps de banco ou arquivos de
  `release/`, `dist*/`.

---

## 6. Pull requests

1. Antes de abrir, rode localmente:
   ```powershell
   npm run lint; if ($?) { npm run typecheck }; if ($?) { npm test }; if ($?) { npm run build }
   ```
2. Abra o PR contra a `main`. O template ([.github/pull_request_template.md](.github/pull_request_template.md))
   pede: o que muda, como testar, e o checklist (testes, Ajuda, CHANGELOG, segurança).
3. Título do PR no mesmo formato do commit principal (`feat(rotinas): ...`).
4. Descreva o **comportamento** que mudou e como verificar, não a lista de arquivos. O que não foi validado
   (por exemplo, "não testado contra o Azure real") é dito explicitamente.
5. Tela nova ou alterada: anexe print do tema claro e do escuro.
6. Se o usuário percebe a mudança, crie `changelog/<assunto>.md` (ver seção 8). Não edite o `CHANGELOG.md`. **Não suba a versão no PR de
   funcionalidade**: isso evita conflito entre PRs paralelos; quem fecha a versão é o PR de release.

### CI

O workflow [ci.yml](.github/workflows/ci.yml) roda em todo PR para a `main` e em todo push na `main`:

`check:file-size` (informativo) → `lint` → `typecheck` → `test` → `build`

Com o CI verde, o próprio autor pode mesclar; a revisão é recomendada, não obrigatória (quando pedir: [PROCESSO.md](docs/PROCESSO.md#5-quem-decide)). O empacotamento (`build:electron`) não roda no CI;
se o PR mexe em `electron-builder.json5`, `scripts/` ou módulos nativos, rode `npm run pack` localmente e diga
isso no PR.

### Revisão

Quem revisa confere, além do código: lógica no service (não no transporte), validação de entrada com os
utilitários existentes, segredos cobertos pela criptografia, arquivo grande que poderia ser dividido, Ajuda e CHANGELOG
atualizados, textos em português e sem dado interno.

---

## 7. Versionamento

[SemVer](https://semver.org/lang/pt-BR/) `MAJOR.MINOR.PATCH`, a partir do `package.json`:

| Sobe | Quando | Exemplo |
| :--- | :--- | :--- |
| **PATCH** | Só correções e ajustes internos, sem funcionalidade nova | 1.105.1 → 1.105.2 |
| **MINOR** | Ao menos uma funcionalidade nova, compatível | 1.104.2 → 1.105.0 |
| **MAJOR** | Quebra de compatibilidade (config, contrato de métricas, remoção de tool MCP ou rota) | 1.x → 2.0.0 |

A versão aparece em vários lugares que precisam bater; o passo a passo está em [docs/RELEASE.md](docs/RELEASE.md).
Cada versão no CHANGELOG tem uma tag `vX.Y.Z` no Git, e cada tag tem sua seção no CHANGELOG.

---

## 8. CHANGELOG

[CHANGELOG.md](CHANGELOG.md) no formato [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Ele não é
só registro: a seção mais recente vira o modal **"Novidades da versão"** dentro do app e as notas da release
no GitHub. Escreva para o usuário do Hub, não para o desenvolvedor.

- Cada PR cria **um arquivo próprio** em [changelog/](changelog/README.md), como `changelog/rollback-mensagem.md`, para não
  disputar o mesmo trecho com os outros. Confira com `npm run changelog:check`.
- O `CHANGELOG.md` só é alterado no PR de release, por `npm run changelog:release`, ou para corrigir o texto de uma versão
  antiga. Item que já está em `[Não lançado]` pode ficar: o comando o aproveita.
- Subseções, nesta ordem e só as que tiverem itens: `### Adicionado`, `### Alterado`, `### Corrigido`,
  `### Segurança` (e `### Removido` quando algo sair).
- Um item por mudança percebida: **negrito curto** com o assunto, depois o que mudou, **onde fica na tela**
  (com os nomes exatos de menus e botões) e como usar.
- Diga o benefício e o comportamento, não a implementação. Nome de função ou arquivo só se o usuário precisar
  dele (ex.: o nome de uma tool MCP).

Bom:

```markdown
### Corrigido
- **Rollback**: depois de restaurar um backup, a mensagem de sucesso sumia na hora e parecia que nada tinha
  acontecido. Agora fica na tela.
```

Evite: `- Corrigido bug no RollbackModal (estado resetado no useEffect).`

---

## 9. Release e compilação

Resumo (detalhes, verificação e plano B em [docs/RELEASE.md](docs/RELEASE.md)):

1. PR `release/X.Y.Z`: sobe a versão, reúne as novidades com `npm run changelog:release`, confere o
   catálogo MCP. Commit `chore(release): X.Y.Z`.
2. CI verde → merge na `main`.
3. Tag anotada no commit da `main` e push da tag. O workflow [release.yml](.github/workflows/release.yml)
   confere tag × `package.json` × CHANGELOG × `main`, compila no Windows e publica instalador, portátil e
   `latest.yml` (auto-update) no GitHub Releases.

Só mantenedores criam tags. Compilar o instalador localmente (`npm run build:electron`), proxy corporativo e
assinatura de código estão no [README](README.md#-como-gerar-o-executável-de-produção-exe).

---

## 10. Decisões e documentação

- O que é issue, spec e decisão, e quando cada uma é obrigatória: [docs/PROCESSO.md](docs/PROCESSO.md). Specs ficam em
  [docs/specs/](docs/specs/README.md), a partir do modelo.
- Decisão de produto ou arquitetura que outra pessoa precisaria conhecer para não desfazê-la ganha um arquivo
  em `docs/decisions/NNNN-titulo.md` (próximo número livre) e uma linha na tabela do
  [README das decisões](docs/decisions/README.md): contexto, decisão, alternativas descartadas e o que ainda
  não foi validado.
- Regra técnica nova que vale para todo o projeto entra no [AGENTS.md](AGENTS.md); se mudar fluxo de
  contribuição, neste guia também.
- Tool MCP nova ou alterada: atualize [docs/MCP_TOOLS.md](docs/MCP_TOOLS.md) (contagem total, descrição e um
  exemplo de prompt).

---

## 11. Usando assistentes de IA

O projeto é desenvolvido em boa parte com assistentes de IA, e o [AGENTS.md](AGENTS.md) é a spec que eles
leem (o `CLAUDE.md` só aponta para ele). Ao usar um assistente:

- Você continua responsável pelo que for commitado: revise o diff inteiro e rode os checks.
- Mantenha o trailer `Co-Authored-By` que o assistente adiciona.
- Quando uma revisão encontrar um erro que o assistente cometeu por falta de regra, acrescente a regra ao
  `AGENTS.md` no mesmo PR.
