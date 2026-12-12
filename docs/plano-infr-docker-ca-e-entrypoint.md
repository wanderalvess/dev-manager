# Plano: INFR-Docker confiar na CA do proxy de inspeção SSL e endurecer o WTA

Status: implementado na branch `feature/imagem-por-versao` do INFR-Docker (commit local `2a85b34`, ainda não enviado ao remoto) e no Hub em 2026-12-09. Testado em containers reais (JDK 8 do WTA e imagem do WSH construída), **não** contra o proxy real. O que sobra está marcado abaixo como pendente.
não foi acessado: o que vale para ele abaixo vem de comandos rodados nos containers e do `entrypoint.sh` do WTA lido em
2026-12-08, e precisa ser confirmado no código quando houver acesso.

## 1. Contexto

O WSH de homologação falhou ao chamar a API do PDVSYNC (serviço de QA, HTTPS):

```
Erro na chamada da API: I/O error on POST request ...: PKIX path building failed:
sun.security.provider.certpath.SunCertPathBuilderException: unable to find valid certification path to requested target
```

Causa: a rede corporativa faz **inspeção SSL (Netskope)**. O certificado entregue ao container não é o do serviço: vem de uma
cadeia reassinada (servidor → intermediária da empresa → raiz `CN=certadmin`, autoassinada), vista com
`openssl s_client -showcerts`. O Windows confia nessa raiz; o JDK dos containers não, porque o `cacerts` é independente da
loja do Windows.

Correção manual que funcionou como caminho (importar a raiz no `cacerts` do JDK que roda o processo e reiniciar):

| Container | Java em uso | `cacerts` | Observação |
|-----------|-------------|-----------|------------|
| `wsh-<nome>` | `/opt/java/openjdk` (processo principal, Spring Boot desempacotado em `/tmp/wsh-app`) | `/opt/java/openjdk/lib/security/cacerts` | Único `cacerts`; sem `-Djavax.net.ssl.*` próprio. |
| `wta-<nome>` | `/opt/pcsist/produtos/winthor-jdk` (`JDK_HOME` do entrypoint) | achar com `find` (JDK 8: `jre/lib/security/cacerts`) | O WTA também chama HTTPS externo pela mesma rede. |

Problema da correção manual: vive no sistema de arquivos do container. Sobrevive a `docker restart`, **não** à recriação
(atualizar o WSH ou o ambiente pelo INFR-Docker ou pelo Hub). Cada ambiente repete o erro.

## 2. Objetivo

Imagens e entrypoints do INFR-Docker que não dependam de correção manual por container: confiar na CA do proxy quando houver
uma, e falhar de forma visível e sem derrubar o container quando algo dá errado.

## 3. Item A: CA do proxy no truststore (tarefa #2)

Opções avaliadas:

| # | Como | Prós | Contras |
|---|------|------|---------|
| 1 | Importar no **build** da imagem (`keytool -importcert` a partir de uma pasta de certificados) | Vale para todo container novo; nada a fazer no boot. | Exige reconstruir a imagem; o WSH pode vir de imagem pronta. |
| 2 | Importar no **entrypoint**, em todo boot, de um diretório montado (ex.: `/opt/pcsist/certs`), de forma idempotente | Funciona com imagem pronta e em ambientes já criados; troca de CA sem reconstruir. | Altera o `cacerts` a cada boot; exige `keytool` e permissão no JDK. |
| 3 | Truststore próprio por volume + `-Djavax.net.ssl.trustStore` | Não toca no JDK. | **Substitui** o `cacerts` padrão (precisa conter todas as CAs); senha no `env` aparece no `docker inspect`. |

Recomendação: **1 + 2**. Build com a pasta de certificados quando existir (padrão para quem está atrás do proxy) e entrypoint
que importa o que estiver no diretório montado. Não adotar a 3.

Requisitos:

- [x] A pasta/argumento de certificados é configurável e **opcional**: sem certificado, nada muda (quem não está atrás de proxy não é afetado).
- [x] Sem caminho de usuário chumbado; o certificado não é commitado a menos que a TI confirme que pode (é uma CA pública da empresa, não chave).
- [x] Alias fixo por arquivo (ex.: `ca-<nome-do-arquivo>`), importação idempotente (`keytool -list -alias` antes) e erro claro se o arquivo não for um certificado válido.
- [x] Verificação ao fim do build e do boot: `keytool -list -alias ...` e linha de log "CA importada: <alias>, SHA-256 <impressão digital>".
- [ ] Impressão digital da raiz conferida com a TI antes de distribuir.
- [x] Nunca desligar a validação de certificado (nem `-Dcom.sun.net.ssl.checkRevocation=false`, nem confiar em tudo).
- [x] Aplicar ao WTA **e** ao WSH (o JDK de cada um é diferente, ver tabela da seção 1).
- [x] Documentar a troca da CA (quando a TI rotaciona, reimportar).

Pronto quando: um ambiente criado do zero (ou recriado) chama o PDVSYNC sem `PKIX path building failed`, nos dois containers, sem passo manual.

## 4. Item B: endurecer o WTA (tarefa #3, Fase 4 do plano de diagnóstico)

Detalhe e evidência em `docs/plano-diagnostico-queda-wta-infr.md`, seções 1 e 7.

- [x] `etc/org.ops4j.pax.logging.cfg` com `log4j2.rootLogger.level = INFO` por padrão (em TRACE o log gira vários arquivos por segundo e derruba o `tail -F`).
- [x] `entrypoint.sh`: o processo principal não pode ser um `exec tail -F` sem proteção. Uma falha do `tail` não deve encerrar o container nem o Karaf (ex.: repetir o `tail` em laço, ou `tail -F ... || true` seguido de `tail -f /dev/null`).
- [x] `update_db_params`: registrar os erros (hoje `2>/dev/null`), e avaliar se deve rodar só na primeira execução (hoje sobrescreve parâmetros da tabela por filial a cada boot).
- [x] `HEALTHCHECK` do WTA (porta 8080 e rota de login), para o Docker mostrar o estado real.
- [x] `max-size`/`max-file` do `json-file` maiores, ou log persistido em arquivo (o início se perde com 50 MB × 5).

## 5. Itens do dev-manager que acompanham

- [x] Catálogo de falhas (`src/shared/infrAiKnownFailures.ts`): nova entrada "PKIX path building failed / inspeção SSL", com o
  sintoma, a causa (CA do proxy ausente no `cacerts`), a verificação (`openssl s_client -showcerts`, ver o emissor) e a correção.
  Padrão: `PKIX path building failed|unable to find valid certification path`. Teste em `infrAiKnownFailures.test.ts` com o trecho do erro.
- [x] Se o INFR-Docker passar a ter opções novas de build (pasta de certificados), o Hub e o relatório de suporte
  (`infrDiagnostic`, "se cada script conhece as opções que o Hub passa") precisam conhecê-las. Registrar no ADR 0004.
- [x] Comandos de verificação copiáveis para o WSH (`keytool -list`, ver truststore em uso), seguindo `infrCheckCommands`.

## 6. Verificações que dependem do acesso ao INFR-Docker

- Onde ficam os Dockerfiles do WTA e do WSH e se o WSH é construído localmente ou vem de um registro de imagens.
- Versão do JDK do WTA e caminho exato do `cacerts`; se `keytool` existe nas duas imagens.
- Se `/opt/pcsist` é volume persistido (muda o impacto do Item A.2 e do `update_db_params`).
- Como o Hub passa opções aos scripts de criação/atualização (para não quebrar o que ele já usa).
- Onde guardar o certificado (repositório do INFR-Docker, pasta montada, ou fora do controle de versão).

## 7. Ordem sugerida

1. Obter acesso ao INFR-Docker (tarefa #1).
2. Item A com a opção 2 (entrypoint, vale para ambientes existentes) e depois a 1 (build).
3. Item B: `INFO` por padrão e o `tail` protegido (resolvem as quedas); depois logs do `update_db_params`, `HEALTHCHECK` e `json-file`.
4. Itens do dev-manager (seção 5) no mesmo ciclo, para o Hub reconhecer as falhas novas.

## 8. Decisões em aberto

- **D1** Onde guardar o certificado da CA e quem o fornece/atualiza (TI).
- **D2** Importar só no entrypoint, só no build, ou os dois (recomendado).
- **D3** `update_db_params` continua rodando em todo boot?
- **D4** O WSH é imagem pronta (então só o entrypoint/volume vale) ou construída aqui?

## 9. Riscos

- Importar uma CA no truststore faz o JVM confiar em tudo o que ela assinar: só a CA oficial da empresa, com impressão digital conferida.
- Mexer no entrypoint de um container em uso: testar em um ambiente de teste, não no que está em uso.
- A CA pode ser rotacionada pela TI: a importação idempotente com alias fixo precisa substituir o certificado antigo.
- O `cacerts` do JDK pode ser somente leitura ou de outro dono em alguma imagem; tratar o erro com mensagem clara.

## 10. Como validar

- Em um ambiente de teste: construir/recriar, rodar `keytool -list -alias ...` nos dois containers, disparar a integração do PDVSYNC e confirmar que não há `PKIX` no log.
- Recriar o container e confirmar que a CA continua confiável sem passo manual.
- Sem certificado na pasta: confirmar que o build e o boot seguem como antes.

## 11. Resultado da implementação (2026-12-09) e o que sobra

- **Feito (2026-12-09):** campo "Pasta da CA do proxy" nos Ajustes da Nova versão; o Hub roda `export CA_CERTS_DIR=<pasta> && ./new_version_env.sh ...`, e o `wta_setup.sh`/`wsh_setup.sh` de dentro montam a pasta.

- **Descobertas no INFR-Docker:** o `wsh-winthor/Dockerfile` já copiava `certs/netskope-totvs-root.crt`, que não está no repositório: o build quebrava para quem não tinha o arquivo. Agora a pasta `certs/` é opcional. O WSH é imagem pré-construída (`docker load`), então o import no boot e a pasta montada cobrem ambientes existentes (D4). `/opt/pcsist` é volume: o nível de log TRACE vive nele e sobrevive à recriação, por isso o boot o baixa para INFO (a imagem já nasce em INFO).
- **Decidido:** D2 os dois (build do WSH e boot de ambos); o build do WTA não importa (o import no boot basta e evita mexer em cinco Dockerfiles de distro além do `COPY`). D3 `update_db_params` continua em todo boot (o comentário do entrypoint o declara intencional), só passou a mostrar os erros.
- **`HEALTHCHECK`:** só a porta 8080 (`nc`), como o próprio entrypoint espera; a rota de login não foi usada por não ser conhecida.
- **Pendente:** D1 (onde guardar o certificado e quem o fornece: a pasta `wsh-winthor/certs/*.crt` está no `.gitignore` até a TI confirmar); conferir a impressão digital da raiz com a TI; testar contra o proxy real (Netskope) e a chamada do PDVSYNC; enviar o commit do INFR-Docker ao remoto (TFS) e reconstruir as imagens; log persistido em arquivo (só aumentamos o `json-file`).
