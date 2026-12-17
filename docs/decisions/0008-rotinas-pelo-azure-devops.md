# 0008 — Rotinas pelo Azure DevOps como alternativa à CCW

- **Data:** 2026-12-17
- **Estado:** implementado (aba **Azure** em Rotinas, 2 tools MCP, API REST). **Não validado contra o Azure real**:
  os testes simulam o Azure e usam pastas temporárias. As regras abaixo vêm do utilitário do time
  (`vhviana/downloadRotinas`: `rotinas.py` e o MCP em TypeScript em `mcp/`), cujo próprio README diz que o formato do
  nome e a consulta de artefatos ainda precisam de validação no Azure real. A primeira execução numa conta
  autorizada deve conferir o nome do pipeline, o formato do número da build e o conteúdo do artefato `Package`.

## Problema

A CCW baixa a rotina, mas não diz qual versão o desenvolvedor liberou. O time passou a publicar as rotinas como
builds de pipelines no Azure DevOps e queria baixá-las de lá, pela versão informada na issue.

## Decisão

- Organização `totvstfs` e projeto `Linha-Winthor` (ambos configuráveis). Cada rotina tem um pipeline
  `PCSIS<código>`; o PDV (2030) tem o seu. **A versão liberada é o número da build** concluída com sucesso
  (`succeeded` ou `partiallySucceeded`). A lista de builds é a lista de versões liberadas.
- **Releases (a versão liberada de fato).** Em `totvstfs/Linha-Winthor` o time publica pelas **releases clássicas**
  (Pipelines → Releases): uma definição por rotina (`PCSIS2130`, `PCSIS125`...), cada release com a versão da build
  que publicou e os estágios que são os canais da CCW (`CCW Suporte`, `CCW - Corrente`, `CCW - Produção`). "Liberada" é
  a release com ao menos um estágio concluído (`succeeded`/`partiallySucceeded`); a tela mostra os estágios de cada
  uma para a pessoa ver em que canal a versão está. Fonte: print da tela de Releases do Azure, não documentação.
  - API: `vsrm.dev.azure.com/<org>/<projeto>/_apis/release/{definitions,releases}` (`$expand=environments,artifacts`).
    O PAT precisa também de **Release: Read**; sem ele as releases ficam de fora e a lista de builds segue.
  - A definição é achada pelo nome exato (`PCSIS<código>`); no PDV, sem nome exato, vale a única que traga `2030`.
  - Escolhida uma release, a instalação usa o `buildId` da build de origem dela e não depende do nome do pipeline
    de build. O `buildId` vem do cliente, então o serviço só o aceita se for a build de uma release liberada da
    rotina com exatamente aquela versão (senão `BUILD_NOT_IN_RELEASES`). A versão digitada à mão vai pelo pipeline
    (`PCSIS<código>`) e, se a build não estiver nele, é achada pela release de mesma versão.
- **Limites de segurança na extração:** o zip é inflado com teto de 2 GiB no total (`maxOutputLength`), segmentos
  terminados em `.` ou espaço e nomes de dispositivo do Windows (`CON`, `NUL`, `COM1`...) são recusados, e a pasta do PDV
  precisa ser absoluta e fora das pastas do sistema.
- **Pipeline do PDV:** o utilitário do time se contradiz. O MCP usa `PCINF2030MG` (e o teste dele confere o
  `PCINF2030MG.zip`); o script Python usa `PCINF2030`. O Hub tenta `PCINF2030MG` e, se não existir, `PCINF2030`; o
  nome usado aparece na tela e no resultado. Confirmar com o time qual é o certo e deixar só um.
- O download pede a versão **exata** (com ou sem `#` na frente, como a issue cita); sem build com esse número, ou sem
  sucesso, o Hub para.
- O artefato `Package` tem prioridade e, achando o arquivo nele, os outros nem são baixados. Sem o arquivo no
  `Package`, tem de haver exatamente um candidato nos demais. Mais de um candidato aborta a operação (melhor parar do
  que instalar o arquivo errado).
- O destino não pode ser link simbólico nem junction (a pasta de destino e cada subpasta do pacote), como no utilitário.
- Diferença deliberada: o utilitário baixa só o arquivo do artefato pela API de containers; o Hub baixa o artefato
  como `.zip` (`$format=zip`, o mesmo caminho do botão Artefatos do Hub Git) e procura o arquivo dentro dele.
- Destinos (os mesmos do utilitário do time):
  - rotina comum: `PCSIS<código>.PC` em `Prod\MOD-<código ÷ 100, 3 dígitos>`;
  - 2075: o `.zip` é extraído em `Prod\MOD-020`;
  - 2030 (PDV): o `.zip` é extraído na pasta de compilados do WinVarejo (`C:\Winvarejo\Compilados`, configurável).
  A pasta de destino precisa já existir; o Hub não a cria.
- Antes de gravar, o pacote é validado inteiro (caminho absoluto, `..`, letra de unidade, nomes repetidos, soma acima
  de 2 GiB e arquivos que o extrator não leu). Cada arquivo é gravado em `.parcial` e só então renomeado. O que for
  substituído vira `.bak` (opcional), e o Histórico & Rollback enxerga o `.PC`.
- Reaproveita o PAT e o `AzurePipelineService` do download de artefatos (PAT só vai a `dev.azure.com`, nunca ao blob
  do redirect). Campos novos em Configurações → Azure: organização (padrão `totvstfs`), projeto (padrão
  `Linha-Winthor`) e pasta do PDV. O PAT é o mesmo do restante da integração (escopo Build: Read).
- MCP: `routines_list_azure_builds` (leitura) e `routines_install_azure_routine` (destrutiva).

## Fora do escopo

- Ler a **issue** (work item) para descobrir a versão sozinho: hoje a pessoa escolhe na lista ou digita a versão.
- Atualização em lote pelo Azure e comparação "instalada × liberada" nos cartões de rotina.
