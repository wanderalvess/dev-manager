# 0004 — Ambientes WinThor (INFR-Docker) pelo Hub

- **Data:** 2026-11-04
- **Versões:** 1.62.0 a 1.67.0
- **Contexto:** testes com o ambiente `homolog` do Nathan e com o ambiente `local` do autor

## Problema

Criar e manter ambientes WinThor (Oracle, WTA/Karaf e WSH em Docker no WSL) depende dos scripts do repositório
INFR-Docker (TFS, branch `feature/imagem-por-versao`). Quando a criação falhava, a pessoa mandava prints soltos, o
Verificar mostrava o erro da tentativa anterior e a IA não tinha o que ler. Cada falha virava uma conversa longa.

## Como os scripts se comportam (o Hub depende disso)

- `new_version_env.sh` roda 5 etapas com `set -euo pipefail`: um erro em qualquer etapa para tudo, e o que já foi
  criado (em geral o banco) fica no ar.
- `wta_setup.sh` reaproveita um container `wta-<nome>` existente como está. O volume `wta-<nome>-data` só é
  preenchido a partir da imagem na primeira criação.
- As portas SSH/JMX/JMS do WTA são fixas por versão, então duas versões iguais no mesmo WSL disputam porta.
- `wta.env.<v>` e `.env.<v>` são por versão, não por ambiente.
- Marcadores lidos pelo Hub no log da criação: `[INFO] Sem --wsh-jar` (WSH é opcional) e o banner `Pronto: ambiente`.
- `restore_rman.sh` (commit `883b3a4` no INFR-Docker) espera o `v$instance` OPEN (até 15 min) e depois o pmon sair,
  com ABORT após 5 min.

## Decisões

1. **Features sempre com o repositório.** Atualizar uma feature sem o repositório dela quebra o Karaf. O manifest
   só reescreve a versão de uma feature quando o catálogo (a 801) traz o repositório correspondente; a lista de
   features existentes é conferida contra os `features.xml` (`infrVersionManifest.ts`, `infrFeatureXml.ts`). A
   conferência conta, além dos `repo mvn:` da lista, os `<repository>` que cada XML puxa e os `featuresRepositories`
   do Karaf (`etc/org.apache.karaf.features.cfg`, lidos do `system/`): é deles que vêm `spring*` e as outras features
   do Karaf, e sem isso a lista da 40 do Nathan era bloqueada à toa (1.67.1).
   **A pessoa não edita a lista.** Feature sem repositório não bloqueia: o Hub busca o repositório na 801 (todo
   serviço é liberado lá) e acrescenta o `repo mvn:`; sem ele, volta para a versão que os repositórios da lista têm;
   sem nenhum dos dois, fica na versão atual e a criação segue com aviso (`repairAbsentFeatures`).
2. **Clonar não bloqueia por versão do banco.** Imagem fora do padrão é aceita (`isValidImageRef`), e um banco de
   linha mais alta só gera aviso: a pessoa quer copiar o que já funciona.
3. **Aviso de scripts desatualizados.** Antes de abrir o terminal, o Hub confere se cada script conhece as opções
   que ele passa (`infrScriptSupport.ts`) e diz qual atualizar, em vez de deixar o script falhar com
   `Flag desconhecida`.
4. **Cada criação começa limpa.** O log anterior vira `.prev` e o Verificar relê do zero (`refreshKey`). Criação que
   para com `[ERRO]` depois de criar parte do ambiente é "A criação parou antes de terminar", com o que foi criado e
   o que falta; Karaf com `has timed out waiting` desta subida (via `docker logs --timestamps` contra o `StartedAt`)
   é "O WTA não termina de subir". Ambiente sem WSH conta como no ar.
5. **Relatório para suporte em vez de print.** Um botão junta versão do Hub, branch/commit/alterações do INFR-Docker,
   suporte dos scripts, `.env` mascarados, Docker, disco, memória, containers, log da criação (primeiros erros, fim e
   `.prev`) e uma leitura só de leitura do banco. Senhas, tokens, `usuário:senha@`, `Authorization` e conexões Oracle
   saem mascarados (`infrDiagnostic.ts`). Os 20 mais recentes ficam na pasta `diagnosticos`.
6. **IA depois da falha.** Quando o Verificar acusa falha, a IA é chamada uma vez, lê o relatório compacto e
   mascarado e um catálogo de falhas conhecidas (`infrAiKnownFailures.ts`), e responde com passos e comandos para
   copiar. Comando destrutivo é só texto: o Hub nunca executa.
7. **Nova versão em passos (opção B do canvas de fluxos).** 1 · De onde copiar (cartões), 2 · O que fazer
   (Atualizar / Só clonar), 3 · O ambiente novo. A frase com campos no meio foi descartada por ser difícil de ler.
   "Gerar" virou "Criar" em tudo que a pessoa lê. O "Antes de criar" confere portas fixas, sobras de `wta-`/`wsh-`/
   volume, configuração por versão, imagem que é apelido de outra e jar do WSH.

8. **Por que um WTA caiu (adendo de 2026-12-08, fases 1 a 3 do plano de diagnóstico).** O Hub passa a ler, do `docker inspect`,
   o código de saída, `OOMKilled`, `FinishedAt` e `State.Error`; do WTA, as linhas do entrypoint (`[ERRO]`...), os erros do
   `tail` e `log4j2.rootLogger.level` (`docker cp ... - | tar -xO`, que funciona parado). `infrExitCause` dá o veredito.
   O comando que baixa o nível de log para INFO é só para copiar: altera o container, e o Hub nunca executa comando que
   altera ambiente. Ao subir um ambiente, o Hub grava o `docker logs -f` de cada container que ele liga em
   `<pasta de dados>/infr-captures/subida-<ambiente>-<data>.log`, sem DEBUG/TRACE (só a contagem), mascarado, com teto de
   5 MB por container e os 20 arquivos mais recentes. Antes de ligar o WTA, confere se `DB_USER`, `DB_PASSWORD` e `DB_HOST`
   estão definidos (só "definida/vazia", nunca o valor); vazio bloqueia, `DB_HOST` que não resolve e serviço que o listener
   não conhece são só avisos. Os nomes das variáveis e os caminhos do WTA vêm do `entrypoint.sh` lido em 2026-12-08.

## Regras de trabalho

- Nunca imprimir credenciais (Nexus `usuário:senha@`, `Authorization: Basic` da Central, `DB_PASSWORD`).
- DDL sugerido é testado antes numa base de teste com backup.
- Containers da pessoa só são parados ou subidos dentro de um teste combinado, e o estado é restaurado depois.
- Falha conhecida mostra "Como resolver" com o comando para copiar, não o erro cru.

## CA do proxy de inspeção SSL (2026-12-09)

Atrás de um proxy que reassina o HTTPS, o WSH e o WTA falham com `PKIX path building failed`: o `cacerts` do JDK de cada
container não conhece a CA da empresa. O INFR-Docker (branch `feature/imagem-por-versao`) passou a importá-la sozinho:

- `import_ca_certs.sh` (igual em `linux-winthor/common` e `wsh-winthor`): importa `*.crt`, `*.pem` ou `*.cer` no `cacerts`,
  opcional, idempotente (alias `ca-<arquivo>`, troca se a CA mudou) e com o SHA-256 no log (`[ca] CA importada: ...`).
- WSH: o Dockerfile importa o que houver em `wsh-winthor/certs/` no build (antes exigia `certs/netskope-totvs-root.crt`, que não
  está no repositório); o entrypoint importa `/opt/ca-certs` a cada boot, e `wsh_setup.sh` monta `CA_CERTS_DIR`.
- WTA: o entrypoint importa `/opt/ca-certs`; `wta_setup.sh` ganhou `--ca-certs <pasta>` (ou `CA_CERTS_DIR`).
- O JDK do WTA é `/opt/pcsist/produtos/winthor-jdk` (`jre/lib/security/cacerts`); o do WSH, `/opt/java/openjdk`. O WSH vem de
  imagem pré-construída (`wsh_setup.sh` faz `docker load`), por isso o import no boot e a pasta montada valem sem reconstruir
  a imagem de certificados, mas o `entrypoint.sh` novo só existe em imagens construídas depois da mudança.

No Hub: a falha 17 do catálogo (`infrAiKnownFailures.ts`) reconhece o erro e aponta a correção, e a aba Verificar ganhou os
comandos `truststore-wta` e `truststore-wsh` (só leitura: listam os aliases `ca-*`). O Hub exporta `CA_CERTS_DIR` (campo "Pasta da CA do proxy" da Nova versão) antes de chamar os
scripts, como variável e não como opção (por isso `infrScriptSupport` não exige `--ca-certs`).

O endurecimento do WTA vai junto: o `tail` dos logs deixou de ser o processo principal (laço com trap de SIGTERM), TRACE/DEBUG
herdado do volume cai para INFO (salvo `WTA_LOG_LEVEL`), os erros da rotina 132 aparecem no log e o `wta_setup.sh` cria o
container com `HEALTHCHECK` na porta 8080 e logs do Docker maiores. Testado em containers reais (JDK 8 do WTA e imagem do WSH
construída); **não** contra o proxy real nem a cadeia do Netskope.

## Aprendido no modo Local (Windows) e aplicado aqui (2026-12-11)

Os testes do modo local ([0006](0006-ambiente-winthor-local-no-windows.md)) mostraram duas coisas que valem também para os
containers:

- **GET ou OPTIONS na rota de login não provam a API.** Com o WTA pela metade a rota responde 405, e o Hub tratava
  qualquer resposta abaixo de 500 (menos 404) como "no ar". A espera da subida, o Verificar e o pós-check agora usam um
  POST com credencial inválida e só aceitam 200, 400, 401, 403 ou 422 (`wtaLoginAnswered`, `WTA_LOGIN_PROBE_BODY` em
  `infrEnvStart.ts`). 404, 405 e 5xx seguem como "ainda subindo" ou travado.
- **O WTA pode se desligar pelo endereço gravado no banco.** Na subida ele compara `IPMOBILE` (rotina 132, `PCPARAMFILIAL`)
  com os IPs da máquina e, se não bate, o wrapper o desliga; o instalador chegou a deixar o texto `$serverhost` ali e em
  `URL_MENSAGEIRO`. A falha 18 do catálogo (`infrAiKnownFailures.ts`) reconhece o log e orienta a conferência, com o SQL só
  para copiar e só em teste com backup. Não foi visto num container: a imagem do INFR-Docker pode já resolver isso no
  entrypoint, e o relatório do Hub ainda não lê esse trecho do `karaf.log` (a falha 18 só aparece se a linha estiver no
  texto que a IA recebe).

## Conferido contra os containers reais (2026-12-22)

Subida do `wta-local` (imagem `linux-winthor:38-debian`) pelo código do Hub, com o `oracle-local` já aberto:

- **O login não sobe por um impasse (deadlock) na subida, não pela mistura de versões.** Testado em 2026-12-23 numa cópia do
  volume (removida depois), com o login dando 404 antes de qualquer mudança:
  - Sem os cinco bundles do core 1.17.6, o `ClassNotFoundException` some e o login segue 404.
  - O dump de threads (`jstack -l`) mostra a `TelemetriaService` do `ferramenta-servidor` e a `paxweb-extender-1` presas uma
    na outra; a `EclipseGeminiBlueprintExtenderThread-1` espera por elas e o `winthor-core-data` nunca publica `WinthorParam`.
    É o mesmo travamento do WTA local no Windows ([0006](0006-ambiente-winthor-local-no-windows.md)).
  - Sem o `ferramenta-servidor` 1.11.7.2 (retirado com o Karaf no ar), o login respondeu 401, o esperado para senha errada.
    Mas na subida limpa seguinte o impasse voltou, agora só com o 1.35.0.3, e o login ficou em 404. **Retirar os módulos
    antigos não corrige**; o 401 dependeu do momento da subida.
  - É uma corrida: este mesmo WTA respondeu login até 2026-11-03 com as duas versões. O contorno é reiniciar, às vezes mais
    de uma vez; a correção é no `ferramenta-servidor` ou no Gemini Blueprint, fora do Hub.
- **As duas versões existem e dão um erro à parte.** A base da imagem (WTA 1.9.3, `utils/pcsist.tar.gz`) traz o core 1.17.6, e
  a lista da 38 instala o 1.38.5.10 por cima sem retirar o antigo, que fica sem feature dona (só sai com
  `bundle:uninstall`). O `winthor-autenticacao` 1.17.6 importa os pacotes em `[1.17,2)`, o Karaf o liga aos do 1.38.5.10 e
  falta `TokenKeyProvider`. A limpeza seria no `install_features.sh` do INFR-Docker. A imagem 39 não foi conferida.
- **`docker restart` pode parar e não ligar:** com o disco cheio de trabalho ele respondeu "tried to kill container, but did not
  receive an exit event" e o container ficou desligado. Conferir o estado depois.
- **O Hub reconhece o impasse e reinicia** (`infrDeadlock.ts`): com a raiz respondendo e o login em 404, lê as threads do Karaf
  com o `jstack` do JDK do WTA. Em Subir ambiente, um impasse comprovado reinicia o WTA na hora, no máximo 2 vezes, e o
  resultado diz que isso aconteceu. Login fora **sem** impasse nunca reinicia. Verificar ambiente continua só lendo: mostra
  a causa e o botão. O reinício é `docker restart || docker start`, porque o restart já deixou o container desligado.
  A JVM só declara o impasse quando vence a espera de 5 min do Gemini (visto entre 4 e 6 min depois da raiz), daí os 8 min de
  prazo a partir da primeira resposta da raiz, que tem 10 min para aparecer. **Validado no `wta-local` real (2026-12-23):** duas
  subidas travaram, o Hub reiniciou as duas vezes e na terceira o login respondeu 401, em 14 min.
- **Ler a imagem:** não usar `docker run` nela; `/opt/pcsist` é `VOLUME` e cada container copia tudo. Montar
  `wta-<nome>-data` só para leitura ou usar `docker cp`.
- **O Hub mostra a classe ausente como observação** (`infrClassFailure.ts`, seção `@@cls`): exige a classe ausente **e** o
  contexto do mesmo bundle falhando, só na subida atual. Não troca o título nem tira o botão de reiniciar.
- **Tempos com o disco cheio de trabalho:** `docker start` levou quase 2 min e uma verificação, 63 s. Os limites passaram a 5 min
  (ligar/reiniciar) e 2 min (verificação). Estourar o limite de ligar não é tratado como falha confirmada.
- **Queda sem causa conhecida** mostra também o erro do Oracle daquela subida, quando houve bundle travado. Um `docker stop`
  comum no WTA termina em 137, sem falta de memória e sem SIGTERM no log, e o texto diz isso sem afirmar que foi a causa.

## Ainda não validado de ponta a ponta

- Modo Atualizar com o catálogo real da 801 (o login do `wta-local` não sobe: ver "Conferido contra os containers reais").
- Chamada real da IA depois de uma falha.
- Leitura do banco num Oracle XE (o ambiente do Nathan).
- Propostas do canvas não feitas: progresso das 5 etapas no Acompanhar e indicador de passo.
- Fases 1 a 3 do diagnóstico de queda contra containers reais: o roteiro do `docker inspect`, a leitura do nível de log, a captura e a pré-checagem só têm teste com dublês.
- `DB_SERVICE`/`DB_SID`/`DB_NAME` como nome do serviço no listener e `getent`/`lsnrctl` dentro da imagem do Oracle: suposição.
