# Versão e release

Passo a passo para fechar uma versão e publicar o instalador. Regras gerais de versionamento e CHANGELOG estão
no [CONTRIBUTING.md](../CONTRIBUTING.md#7-versionamento). Só mantenedores com permissão de push de tag publicam.

Visão geral:

```
PRs de funcionalidade (um arquivo em changelog/)
        │
        ▼
PR release/X.Y.Z  ──CI verde──►  merge na main  ──►  tag vX.Y.Z  ──►  release.yml  ──►  GitHub Releases
                                                                       (Windows)        Setup, Portable, latest.yml
```

O app instalado procura atualização no GitHub Releases (`electron-updater` lê o `latest.yml`). Ou seja: **publicar
a release entrega a versão para todo mundo que tem o Hub instalado.** Não publique nada que não esteja na `main`
com CI verde.

---

## 1. Escolher o número

Olhe os arquivos de [changelog/](../changelog/README.md) e, se houver, a seção `## [Não lançado]` do
[CHANGELOG.md](../CHANGELOG.md):

- Só `### Corrigido` / ajustes → **PATCH** (1.106.0 → 1.106.1)
- Tem `### Adicionado` → **MINOR** (1.106.0 → 1.107.0)
- Quebra compatibilidade → **MAJOR** (combine antes com o mantenedor)

## 2. Branch de release

```powershell
git switch main
git pull
git switch -c release/1.107.0
```

## 3. Subir a versão

```powershell
npm version 1.107.0 --no-git-tag-version
```

Isso muda só a versão do app no `package.json` e nas duas entradas da raiz do `package-lock.json`.
**Não** faça localizar-e-substituir do número no lock: dependências com o mesmo número mudariam junto.
O `--no-git-tag-version` é obrigatório: a tag é criada depois, no commit da `main`, não na branch.

## 4. Atualizar os pontos que repetem a versão

| Arquivo | O que mudar |
| :--- | :--- |
| `CHANGELOG.md` | Rode `npm run changelog:release`, depois do passo 3: ele cria `## [1.107.0] - AAAA-MM-DD` e apaga os arquivos de `changelog/`. Reordene ou ajuste o texto se precisar |
| `src/mcp/index.ts` | 2 fallbacks `'X.Y.Z'` perto do topo (usados quando o MCP não acha o `package.json`) |
| `src/renderer/src/components/help/helpData.tsx` | 3 fallbacks `appInfo?.appVersion \|\| 'X.Y.Z'` |
| `docs/MCP_TOOLS.md` | Se entrou ou mudou tool MCP: contagem total e entrada da tool |

Para conferir que nada ficou para trás (troque pela versão anterior):

```powershell
git grep -n "1.106.0" -- src docs package.json
```

O único resultado aceitável é histórico (CHANGELOG, decisões). Releia a seção nova do CHANGELOG como usuário:
ela aparece no modal **Novidades da versão** e nas notas da release. Para ver como vai ficar:

```powershell
npm run release:notes
```

(gera `release/RELEASE_NOTES.md` e `release/LEIA-ME.txt`; a pasta `release/` não é versionada).

## 5. Verificar e abrir o PR

```powershell
npm run lint; if ($?) { npm run typecheck }; if ($?) { npm test }; if ($?) { npm run build }
```

Recomendado, se a versão mexeu em empacotamento, módulos nativos ou MCP:

```powershell
npm run pack
```

Commit e PR:

```powershell
git add package.json package-lock.json CHANGELOG.md changelog src/mcp/index.ts src/renderer/src/components/help/helpData.tsx docs/MCP_TOOLS.md
git commit -m "chore(release): 1.107.0"
git push -u origin release/1.107.0
gh pr create --base main --title "chore(release): 1.107.0" --body "Fecha a versão 1.107.0. Notas: seção [1.107.0] do CHANGELOG."
```

> Versão pequena de uma pessoa só (um fix urgente) pode subir a versão no próprio PR do fix, como já foi feito
> no histórico (`fix(...): ...; release 1.105.1`). O resto do processo é igual.

## 6. Merge e tag

Com o CI verde, faça o merge. Depois, **a partir da `main` atualizada**:

```powershell
git switch main
git pull
git tag -a v1.107.0 -m "v1.107.0"
git push origin v1.107.0
```

A tag tem de estar num commit que já está na `main`; o workflow recusa outra coisa.

## 7. O workflow de release

O push da tag dispara o [release.yml](../.github/workflows/release.yml), num runner Windows:

1. Confere que a tag é igual a `v` + versão do `package.json`.
2. Confere que o CHANGELOG tem `## [X.Y.Z]`.
3. Confere que o commit da tag está na `main`.
4. `npm ci --onnxruntime-node-install-cuda=skip`
5. `npm run build:electron -- --publish never` (instalador NSIS, portátil, pasta `release/`, MCP).
   O segredo `SUPPORT_CHAT_WEBHOOK_URL` do repositório (webhook do Google Chat que recebe os chamados) entra aqui; sem ele,
   **Suporte e feedback** só guarda o feedback na máquina, sem enviar nada. A URL fica dentro do instalador, que é público: se chegar spam, apague o webhook no
   espaço, crie outro, troque o segredo e publique uma versão.
6. `npm run release:publish`: cria a release `vX.Y.Z` com as notas do CHANGELOG e envia
   `HubManager-Setup-X.Y.Z.exe`, o `.blockmap`, o `latest.yml` e `HubManager-Portable-X.Y.Z.exe`.

Acompanhe:

```powershell
gh run list --workflow release.yml --limit 3
gh run watch
```

## 8. Conferir a release

```powershell
gh release view v1.107.0
```

Tem de ter: os 4 arquivos acima, não estar como rascunho e estar marcada como **Latest**. Depois, num Hub
instalado da versão anterior, **Ajuda → Sobre → Verificar atualização** deve oferecer a nova.

---

## Quando algo dá errado

**O workflow falhou na conferência** (tag × package.json × CHANGELOG × main): corrija na `main` por PR, apague a
tag e crie de novo no commit certo:

```powershell
git push origin :refs/tags/v1.107.0
git tag -d v1.107.0
git switch main; git pull
git tag -a v1.107.0 -m "v1.107.0"
git push origin v1.107.0
```

Só faça isso **antes** de a release ser publicada. Versão já publicada não é reaproveitada: corrija e lance a
próxima PATCH.

**O build falhou no runner e não dá para corrigir agora** (plano B, numa máquina Windows de mantenedor, com
`gh` autenticado e no commit da tag):

```powershell
git switch --detach v1.107.0
npm ci --onnxruntime-node-install-cuda=skip
npm run build:electron
git restore build/installerHeader.bmp build/installerSidebar.bmp
npm run release:publish
```

O `build:electron` regrava as imagens do instalador em `build/`; o `git restore` evita commitá-las por engano.
Se a máquina tiver o certificado de assinatura (`.env.codesign`), os executáveis saem assinados; o runner do
GitHub não tem, então saem sem assinatura. Atrás de proxy com inspeção SSL, veja
[Build atrás de proxy](../README.md#build-atrás-de-proxy-corporativo-tls-e-mirrors).

**Release publicada com problema grave**: não apague a release (quem já atualizou fica sem caminho de volta e o
auto-update se perde). Corrija e publique a próxima PATCH o quanto antes; se precisar tirar a versão do
auto-update imediatamente, edite a release ruim para não ser a `Latest` e marque a anterior como `Latest`
(`gh release edit vX.Y.Z --latest`).

---

## Checklist rápido

- [ ] Número escolhido pelo conteúdo de `changelog/`
- [ ] `npm version X.Y.Z --no-git-tag-version`
- [ ] `npm run changelog:release`, com o texto relido como usuário
- [ ] Fallbacks em `src/mcp/index.ts` (2) e `helpData.tsx` (3)
- [ ] `docs/MCP_TOOLS.md`, se mudou tool
- [ ] `git grep` da versão anterior limpo
- [ ] lint, typecheck, test, build (e `pack`, se mexeu em empacotamento)
- [ ] PR `chore(release): X.Y.Z` mesclado com CI verde
- [ ] Tag anotada `vX.Y.Z` na `main` e push
- [ ] Workflow verde e `gh release view` com os 4 arquivos, marcada como Latest
