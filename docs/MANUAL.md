# Manual de montagem do ambiente WinThor (WTA, WSH, PDV Omni, PDVSync)

Fontes usadas (todas enviadas pelo time):

- **[CI]** *Configuração inicial integração* (PDF, 59 páginas, "Equipe Integração").
- **[WSH]** *WSH – Winthor Smart Hub – Integrações* (PDF do TDN, 114 páginas).
- **[WTA]** *Tutorial WinThor Anywhere v1.11* (PDF, PC Sistemas, 2019).

> **O que este manual não cobre.** Nenhuma das fontes explica como **apontar o Karaf para um banco específico**. As partes marcadas com **[Hub]** (instalação pelo Hub, login que não sobe e nível de log do Karaf) vêm do repositório, não dos PDFs. Essas seções estão em [Lacunas](#lacunas-o-que-ainda-falta-nas-fontes). A página da Central de Atendimento (seção *Linha Winthor*) recusou acesso automatizado e não foi lida.
>
> **Segredos.** Os PDFs trazem senhas, `client_secret`, senha de certificado e usuário do BUS. Elas **não foram copiadas** aqui. Pegue-as no documento original ou com o responsável do time.

## Sumário

1. [Visão geral e ordem de instalação](#1-visão-geral-e-ordem-de-instalação)
2. [Oracle 11g](#2-oracle-11g)
3. [WinThor](#3-winthor)
4. [WTA (WinThor Anywhere)](#4-wta-winthor-anywhere)
5. [WSH (Winthor Smart Hub)](#5-wsh-winthor-smart-hub)
6. [Rotina 2650: configurar a integração](#6-rotina-2650-configurar-a-integração)
7. [Rotina 2660 e operação do WSH](#7-rotina-2660-e-operação-do-wsh)
8. [SiTef Demo](#8-sitef-demo)
9. [PDV Omni](#9-pdv-omni)
10. [Servidor de faturamento (2099)](#10-servidor-de-faturamento-2099)
11. [PDVSync](#11-pdvsync)
12. [Primeira venda e conferência](#12-primeira-venda-e-conferência)
13. [Atualização para o ambiente V3](#13-atualização-para-o-ambiente-v3)
14. [Perguntas rápidas: onde baixo…?](#14-perguntas-rápidas-onde-baixo)
15. [Lacunas](#lacunas-o-que-ainda-falta-nas-fontes)

## 1. Visão geral e ordem de instalação

Instalações necessárias [CI]:

- Windows 11 acima da versão 22 (ou anterior, com o procedimento do documento "Error PDVOMNI").
- Oracle 11g 32 bits.
- WinThor versão mínima 34.
- Servidor de faturamento (rotina 2099).
- WTA na versão 35.
- PDV Omni.
- Serviços do PDVSync.
- SiTef Demo.
- Parametrização WinThor (TDN, página `770952459`).

Ordem sugerida pelo próprio roteiro: Oracle → WinThor → WTA → SiTef → WSH (+ rotina 2650) → PDV Omni → 2099 → PDVSync → primeira venda.

## 2. Oracle 11g

Não é instalação manual. Abre-se chamado [CI]:

1. Abra chamado em `https://atendimento-totvs.atlassian.net/`. Exemplo de chamado: `.../servicedesk/customer/portal/48/GAT-5906`.
2. Informe que é **Oracle 11g 32 bits**.
3. SLA: 1 a 2 dias.
4. A instalação precisa de um **backup modelo** para importar. O exemplo é o ambiente MATCON: conecte por Área Remota (MSTSC) no host `goisrvaplhom019` e gere o backup com DBeaver ou PL/SQL.
5. Sem acesso ao servidor: peça no mesmo link, para a área de segurança e acessos.

Documentação opcional (TDN): `pageId=190513613` e `pageId=243657807`.

## 3. WinThor

Mesmo procedimento do Oracle: chamado no mesmo portal, SLA de 1 a 2 dias, mesmo backup modelo [CI].

## 4. WTA (WinThor Anywhere)

### Requisitos [WTA]

- Windows 7 ou superior, ou Linux 64 bits (homologados CentOS e Debian).
- 2 ou mais núcleos a 2 GHz, **8 GB de RAM disponíveis**, 20 GB de disco.
- Internet com liberação em firewall/proxy de `repo.pcinformatica.com.br`, `hub.pcinformatica.com.br` e `servicos.pcinformatica.com.br`.
- Conexão com o banco do WinThor. Navegadores: Chrome ou Firefox.
- **Máquina dedicada.** Não instalar junto do servidor NF-e.
- Acesso de fora da empresa exige que a TI exponha o serviço.

### Instalação (Windows ou Linux gráfico) [WTA]

1. Baixe o instalador em `http://servicos.pcinformatica.com.br/instaladorwta` (o zip traz também o PDF do tutorial).
2. Execute como Administrador e avance até a tela do banco.
3. **Banco**, de duas formas:
   - *Usar TNS* (comum em Oracle RAC): escolha o `tnsnames.ora` e informe o **alias**.
   - Sem TNS: endereço do banco, porta (padrão **1521**) e alias (SID ou nome do serviço).
   - Nos dois casos: usuário e senha do banco, **Loja** e **Empresa** (iguais aos da tela de login do WinThor).
4. Conta de serviço no formato `DOMINIO\conta` ou `MAQUINA\Administrador`. O administrador é recomendado, para o WTA acessar certificados e impressoras. No Linux esse passo não aparece.
5. Portas: **HTTP** (libere no firewall), **SSH**, **RMI** e **Mensageiro**. Se houver proxy, marque *Utilizar Proxy* e informe protocolo, host, porta, usuário e senha.
6. Avance por *Pacotes de Instalação* e *Resumo* até concluir.
7. Estrutura criada: `C:\pcsist\produtos\{artemis, winthor-jdk, winthor}` (Linux: `/opt/pcsist/produtos`). **Não mude essa estrutura.**

### Instalar pelo Hub, no Windows [Hub]

> Vem do próprio Hub (decisão `docs/decisions/0006-ambiente-winthor-local-no-windows.md`), não dos PDFs.

1. Abra o Hub com *Executar como administrador*. Sem isso, só a opção *Baixar e abrir o instalador* funciona.
2. **Ambiente WinThor**, escolha **Ambiente local (Windows)** e abra o **Assistente do ambiente**. À esquerda ficam as etapas, com o que já existe, o que falta e quem faz; à direita, o que o Hub instala. *Ver no guia* abre a explicação de cada etapa.
3. Em *Instalar o WTA* (o bloco some depois que o WTA está instalado), informe o banco (pelo `tnsnames.ora` ou por endereço, porta e SID), **Loja**, **Empresa** e as portas.
   - *IP ou nome do servidor*: vazio usa `localhost`. Se outros computadores vão acessar o WTA, informe o IP.
4. Clique em *Instalar automaticamente*. Antes de baixar os 420 MB, o Hub confere:
   - **se o banco responde**: sem ele a instalação não começa, porque o WTA depende do banco para subir;
   - **se o JDK já existente é o Java 8**: outra versão em `winthor-jdk` faz o WTA falhar na subida.
5. No fim, o Hub espera o login do WTA responder e, se preciso, reinicia o serviço `WinThor` até 2 vezes.

### WTA no ar, mas o login não sobe (erro 404) [Hub]

> Vem de testes do Hub com o WTA no Windows e em Docker (dezembro de 2026), não dos PDFs.

**Sintoma:** a página inicial do WTA abre, mas o login dá 404 e continua assim. No log aparece `has timed out waiting for`.

Confira nesta ordem:

1. **O banco está respondendo?** O WTA que liga antes do banco não se recupera sozinho. Ligue o banco e depois reinicie o WTA.
2. **Já deu tempo?** O WTA costuma levar de 5 a 10 minutos, e mais com a máquina ocupada.
3. **O WTA travou na subida?** Às vezes dois módulos internos esperam um pelo outro para sempre. Depende do momento da subida: a mesma instalação sobe numa vez e trava na outra. **Reinicie o WTA**; pode ser preciso mais de uma vez.
   - **Docker:** use *Iniciar* (Assistente do ambiente → Ambientes) ou *Subir ambiente* (Containers). O Hub reconhece o travamento e reinicia sozinho, até 2 vezes. *Verificar ambiente* mostra a causa e o botão *Reiniciar o WTA*, mas não reinicia por conta própria.
   - **Windows:** reinicie o serviço `WinThor` em `services.msc`.

Para confirmar o travamento, liste as threads no console do Karaf (`threads --locks`). Em Docker, o console precisa do Java do próprio WTA (troque `wta-local` pelo seu container):

```bash
docker exec -it -e JAVA_HOME=/opt/pcsist/produtos/winthor-jdk wta-local /opt/pcsist/produtos/winthor/bin/client
```

Sem o `JAVA_HOME`, algumas imagens respondem `java command not found`. O comando pronto está em *Verificar ambiente*.

### Linux por console [WTA]

```bash
chmod +x winthor-setup-<versão>.run
sudo ./winthor-setup-<versão>.run
```

Na tela de boas-vindas digite `1` e Enter; o resto é pergunta e resposta, com os mesmos dados acima.

### Configuração inicial [WTA]

1. O navegador abre sozinho. Se não abrir: `http://<host>:<porta>/instalador` (por exemplo `http://localhost:8080/instalador`).
2. Confira a lista de rotinas padrão e clique em *Continuar*. Se aparecer *Dependências* de banco (tabela, procedure, function), atualize o que for listado e marque de novo.
3. *Instalar*. Depois de instalar, o acesso é `http://<host>:<porta>/`. Entre com usuário e senha do WinThor.

No Hub: o **Assistente do ambiente** local confere se o login do WTA responde. Se não responder, mostra o botão *Abrir a configuração*.

### Rotinas do WinThor dentro do WTA [WTA]

Para abrir rotinas do WinThor (não web) pelo menu do WTA, o terminal precisa ser Windows, com WinThor e **WinThor Start** instalados. Se faltar, o WTA oferece o instalador: *Modo Padrão* (estação própria) ou *Modo Navegador* (terminal server). Um ícone aparece ao lado do relógio.

### Nível de log do Karaf (TRACE) [Hub]

> Esta seção **não vem dos PDFs**: vem da investigação registrada em `docs/plano-diagnostico-queda-wta-infr.md` (caso de 2026-12-08, WTA em Docker) e do catálogo de comandos do Hub (`src/shared/containerCommandSuggestions.ts`). Os caminhos são os do WTA do INFR-Docker (`/opt/pcsist/produtos/winthor`); confira no seu ambiente.

- O nível fica em `etc/org.ops4j.pax.logging.cfg`, na chave `log4j2.rootLogger.level`.
- **Em `TRACE` o log vira uma enxurrada:** o Karaf girou o arquivo de 32 MB várias vezes por segundo (~800 mil linhas em ~30 s) e derrubou o `tail -F` do container, que caiu sozinho. Use `INFO` no dia a dia e `TRACE` só por poucos minutos, para diagnosticar.
- Ver o nível atual:

```bash
grep rootLogger <WTA_HOME>/etc/org.ops4j.pax.logging.cfg
<WTA_HOME>/bin/client "log:get"
```

- Mudar **sem editar o arquivo** (vale até reiniciar; o cliente do Karaf aceita o comando como argumento e sai):

```bash
<WTA_HOME>/bin/client "log:set TRACE"
<WTA_HOME>/bin/client "log:set INFO"
```

- Para fixar, troque `log4j2.rootLogger.level` no arquivo (com o container parado, se for Docker) e reinicie.
- No Hub, a tela de containers tem chips ERROR/WARN/INFO/DEBUG/TRACE e "ocultar DEBUG/TRACE" para achar o `ERROR` em um log em TRACE.

## 5. WSH (Winthor Smart Hub)

### Requisitos [WSH] [CI]

- **Servidor dedicado**: Windows 10+ ou Server 2012+ de 64 bits, 4+ núcleos a 2 GHz, **8 GB de RAM (16 GB recomendado)**, 50 GB de disco.
- **Java 1.8**, Oracle 11g (release 11.2.0.4 ou superior) e WTA instalado e acessível na rede.
- Em estação comum ou servidor compartilhado a JVM pode ser encerrada por falta de recurso e parar tudo; a TOTVS não garante o funcionamento.
- Crie no WinThor (rotina **528**) um usuário dedicado à integração, com senha forte.

### Certificado no `cacerts` do Java [CI]

1. Abra o **Portecle** (`portecle.jar`).
2. Segundo ícone, *Open keystore file*, e escolha o `cacerts` do Java.
3. A senha padrão do `cacerts` é `changeit`.
4. *Import Trusted Certificate* e selecione o certificado `sp01-ZEUS-CA`.

Pelo Hub: o **Assistente do ambiente** local confere se o certificado está no Java que o WSH usa (normalmente `C:\pcsist\produtos\winthor-jdk\jre`). Se faltar ou estiver vencido, mostra o comando para copiar. Rode-o como administrador e reinicie o WSH.

### Serviços pela rotina 801 do WTA [WSH]

**[Hub]** Dá para fazer o mesmo no Hub, em *Rotinas → Serviços (801)*: ele mostra as dependências antes de instalar e confere a versão depois.

1. WTA, rotina **801 – Atualização de Serviços Web**, botão *Instalações*.
2. Instale `winthor-integracao-2650` na última versão de produção. Ele pede `winthor-integracao-config` como dependência. Isso cria no banco as tabelas, sequences e triggers do WSH.
3. Para a rotina 2660, instale também `winthor-integracao-2660` (pede `winthor-integracao-config` e `winthor-integracao-ferramenta`).

Pelo Hub: no **Assistente do ambiente** local, quando falta um desses serviços e o login do WTA responde, aparece *Instalar pela 801*. A janela já abre com o serviço procurado e instala no WTA deste Windows. Precisa do usuário e da senha do WTA em Configurações.

### Instalar o executável [WSH] [CI]

- O instalador do WSH vem de um dev ou QA responsável pelo WSH. Link citado: `http://servicos.pcinformatica.com.br/autoservico/instaladores/WSH/`. No passo 3 do instalador há três opções:
  1. **Instalação completa**: instalação inicial ou reinstalação.
  2. **Alterar o arquivo de configuração**: troca senha de banco etc.
  3. **Atualização da versão**: troca só o `.jar` e mantém as propriedades.
- O WSH roda como o serviço do Windows **WSH – Winthor Smart Hub** (`services.msc`).

### Instalar ou atualizar pelo Hub [Hub]

Em **Ambiente WinThor → Ambiente local (Windows) → Assistente do ambiente**, com o Hub aberto como administrador:

- **Instalar o WSH:** escolha a versão, confira os dados do banco (vêm do WTA instalado, menos a senha) e clique em *Instalar automaticamente*.
- **Atualizar o WSH pelo Hub:** troca só o `.jar` e guarda o atual. O `dbConfig.properties` não é alterado.

O serviço do WSH pode aparecer como em execução e estar parado em "Banco de dados indisponível" no log. Nesse caso, resolva o banco primeiro.

### Rotina 2650 no menu do WinThor [CI]

1. Rotina **529 – Cadastrar Rotina do Sistema**.
2. Módulo **26** e sub-módulo **3** (crie-os se não existirem).
3. Em *Rotinas do Sistema*, vá ao último registro e use a seta para baixo para abrir uma linha nova: sequência `0`, código `2650`, nome `Winthor Smart Hub`, *Exibir menu* `S`, *Rotina Web* `S`.
4. Pesquise `2650` no WTA.

### Conexão com o banco: `dbConfig.properties` [WSH]

Arquivo `C:\pcsist\produtos\winthor-integracao-core\dbConfig.properties`. O padrão vem com **SID**:

```properties
db.datasource.url=jdbc\:oracle\:thin\:@SERVIDOR\:1521\:SID
```

Se o banco usa **service name**, troque para:

```properties
db.datasource.url=jdbc:oracle:thin:@SERVIDOR:1521/NOME_DO_SERVICO
```

Para saber qual vale, consulte `C:\oracle\product\<versão>\network\admin\tnsnames.ora`. Essa é a resposta para "buscar o banco X" **no WSH**. Para o Karaf, veja as [lacunas](#lacunas-o-que-ainda-falta-nas-fontes).

### Logs [WSH]

`C:\pcsist\produtos\winthor-integracao-core\logs\winthor-integracao-core.out.log`.

## 6. Rotina 2650: configurar a integração

Layouts, rotas, variáveis e fluxos estão no banco; a 2650 é a tela que os edita.

### Assistente de Configuração (instalar layouts) [WSH]

1. 2650, opção 2 *Assistente de Configuração*. Escolha a integração, o tipo e a versão do layout e o ambiente. *Atualizar* e confirme.
2. **O serviço do WSH precisa estar parado.** Não há rollback nem downgrade de layout. Confirme com o time qual versão é a segura.
3. Se faltarem serviços, um modal mostra o que instalar (dá para instalar direto do validador).
4. O wizard segue por: empresas (*Configurar*), parâmetros, agendamentos e fluxos. Salve em cada tela e finalize.
5. Para atualizar layout: mesma tela, nova versão, digite `CONFIRMAR`.

### Integrações [CI] [WSH]

- Em *Integrações*, edite o ID 2 **WINTHOR-WTA** e coloque a URL da sua máquina em *URL Sistema Externo*.
- Campos de uma integração nova: nome, URL do sistema externo, *Utiliza WTA*, filial, tempo de expiração do token (segundos). O token é gerado depois.
- **Multifilial**: marque *Utiliza Multifilial* como Sim. Para cada filial informe nome, código, código externo, URL base, ativo, tempo de expiração, access token e refresh token. Depois *Próximo* e *Salvar*. Dá para incluir multifiliais depois, editando a empresa.

### Fluxos [CI] [WSH]

- Todos os fluxos vêm **desabilitados**. Parametrize **todas as rotas** do fluxo antes de ativar.
- Ao habilitar, confira lotes pendentes. Se sobrar algum, encerre manualmente (`S`) e rastreie o lote no PDVSync:

```sql
SELECT * FROM PCINTEGRACAOVARIAVEISTEMP WHERE ENCERRADO = 'N';
```

- No menu do fluxo (três pontos): *Editar*, *Ativar*, *Desativar*, *Excluir* (definitivo) e *Gestão de Fluxo*.
- *Gestão de Fluxo* tem: últimas execuções, **carga online** (altera parâmetros e *Revisar e executar*), **limpeza de carga** (pede palavra de confirmação), **agendamento** (por thread, com delay inicial, ou do fluxo principal) e **evento** (exige `app.fluxo-evento.habilitar`).
- Recursos do fluxo: `AutenticadorRefreshTokenApi`, `BuscaRotaServicoPaginada` e `NaoPaginada`, `CriaVariavelTemporaria`, `FinalizaVariavelTemporaria`, `PersisteIntegracao`, `EnvioIntegracaoStatusRecebido` (e `EmProcessamento`, `Lote`) e `ConsultarStatusPosIntegracao`. A ordem em que são inseridos é a ordem de execução.

### Parâmetros [CI] [WSH]

- Tela *Parâmetros*: filtre pelo ID da rota, ou use *Global*. Tipos de chave: BODY, PARAMS, REQUEST, RESPONSE, HEADER. Tipos de valor: STRING, INTEGER, DOUBLE, DATE, SELECT no banco ou ENCRYPTED. A caixa *WTA* grava o valor em MD5 no padrão do login do WTA.
- Ao editar um valor, **Replicar para** copia o mesmo valor para os parâmetros de mesmo nome em outras rotas.
- Chaves a preencher no ambiente de teste:
  - `INQUILINO`: seu `id_inquilino`, em todas as rotas (use *Replicar para*). **Não use o inquilino do exemplo do PDF.**
  - `PROPRIETARIO`: `{{MASTER_ID_PROPRIETARIO}}` fica **9999**; `{{FILIAL_ID_PROPRIETARIO}}` e o `ADICIONAR_ID_PROPRIETARIO` recebem a sua filial (ex.: 1).
  - `FILIAL`: `{{FILIAL}}` com a sua filial.
- **Login do PDVSync (rota RAC LoginPDVSync):** `CLIENT_ID` = `winthor_pdv_sync`; `URL_RAC_PDVSYNC` = `https://pdvsyncwinthor.rac.dev.totvs.app/totvs.rac/connect/token`; `USERNAME` e `PASSWORD` = seu cadastro no RAC. O `CLIENT_SECRET` está no PDF original.
- O cadastro no RAC é pedido ao PO. Você recebe e-mail e tem **24 horas** para criar a senha.

### Outras telas da 2650 [WSH]

- **Detalhes técnicos** (item 1): consulta por período, rota e status (Recebido, Processando, Falha, Sucesso, e os de ambiente de destino).
- **DE/PARA** (item 6): cadastro, edição e exclusão (irreversível), por exemplo código alternativo de `PCPRODUT`.
- **Transformação de layouts** (item 8): cole o JSON de entrada e o layout JOLT e veja o resultado.
- **Monitor Serviços WSH**: CPU, memória, threads e logs.
- **Acompanhamento de Cargas** (WSH 37+): exige habilitar *acompanhamento de carga* na 2660.
- **Carga Inicial** (WSH 39+, com `winthor-integracao-2650` e `-config`): escolha os fluxos, ajuste a ordem e parâmetros, e inicie. Se o fluxo já rodou, a carga anterior é limpa.

## 7. Rotina 2660 e operação do WSH

Para usar a 2660: instale `winthor-integracao-2660` na 801 e, na rotina **530** do WinThor, habilite *1 – Permite controlar opção 'Atualização de dados para Integração'* [WSH].

- **Contrato digital** (WSH 1.37+): enquanto não for aceito, menus e endpoints das rotinas 2650 e 2660 ficam bloqueados. O usuário precisa da permissão na 530. O aceite fica no log do WTA (rotina 810). Para ver contratos: 2660, *Visualizar Contratos Digitais*.
- **Configurações centralizadas** (item 2): substituem o `app.properties`. Na primeira subida de uma versão nova, o WSH importa o arquivo para a tabela `PCINTEGRACAOPARAMWSH`, faz backup e deixa no `dbConfig.properties` só o acesso ao banco e ao WinThor. Só há visualização e edição de valores.
- **Restart automático**: `app.restart-automatico.habilitar` (padrão `true`), `.minuto` e `.hora`. Em **carga inicial, desabilite**.
- **Expurgo geral**: `app.integracao-core.excluir` (padrão `true`), `.minimo-dias` (120), `.tipo-dado` (1 enviados, 2 recebidos, 3 ambos), `.agendador` (cron `0 0 2 * * *`), `.tipo-status` (0 ambos, 2 sucesso, 3 falha). **Expurgo por fluxo**: `.agendador.pfluxo` (`0 0 3 * * *`) e o campo `EXPURGODIAS` no layout do fluxo. Tabelas afetadas: `PCINTEGRACAOCORE` (só status 2), `PCINTEGRACAODADOSRECEBIDOS`, `PCINTEGRACAOVARIAVEISTEMP`, `PCINTEGRACAOLOGEXCLUSAODADOS`, `PCINTEGRACAOEVENTORECEBIDO`.
- **Reprocessamento automático** (WSH 1.37+): `app.reprocessar.dados.rejeitados=true`, `app.reprocessamento-tentativas-primeira-hora` (6) e `app.reprocessamento-maximo-tentativas-demais-horarios` (100). Só reprocessa rotas do tipo BUSCAR com fluxo ativo e o conceito de `IDINTERNO`.
- **Atualização de datas nulas**: preenche com `01/01/1900` ou data escolhida, para otimizar a carga.
- **Alertas** (WSH 38+): crie primeiro uma *Notificação* (e-mail ou WhatsApp), depois os alertas SERVICO INATIVO, ERRO PROCESSAMENTO e ALERTA MANUAL. Horário diário: `app.habilitar-horario-alerta-diario` (`0 0 9 * * *`). No Gmail é preciso liberar apps de terceiros.
- **API de eventos**: `POST winthor/integracao/fulfillment/v1/evento` (exige login no WTA e `winthor-integracao-config` 1.35.1.16+). Campos obrigatórios: `origem`, `codigoOrigem`, `codigoProcesso`. Resposta `201`.
- **Saúde da aplicação**: `http://localhost:8090/swagger-ui/index.html` (`winthor-integracao-core` 1.39.13.4+).

## 8. SiTef Demo

Versão 8.0.0.5 [CI]:

1. Baixe o instalador e o tutorial do Drive do time e siga o artigo da Central de Atendimento `4422602030743-TT-SITDEMO-Baixar-Instalar-e-Configurar`.
2. Peça o **token** a renato.rodrigues@totvs.com.br (licença **por máquina**).
3. Abra o *Configurador* como administrador e adicione o token.
4. Inicie o SiTef pelo menu Iniciar. Ele abre várias telas, que **não devem ser fechadas**.

Para homologação com o PDV Omni (instalador `SiTef_S.v8.0.0.8.x86.msi`), rode no PostgreSQL do PDV:

```sql
UPDATE parametro_valor SET valor = '00000000' WHERE id_parametro = (SELECT id FROM parametro WHERE chave = '31'); -- Empresa TEF
UPDATE parametro_valor SET valor = '127.0.0.1' WHERE id_parametro = (SELECT id FROM parametro WHERE chave = '30'); -- Servidor TEF
UPDATE parametro_valor SET valor = '127.0.0.1' WHERE id_parametro = (SELECT id FROM parametro WHERE chave = '38'); -- Servidor TEF auxiliar
UPDATE parametro_valor SET valor = '00000000' WHERE id_parametro = (SELECT id FROM parametro WHERE chave = '39'); -- Empresa TEF auxiliar
-- sem pinpad: permitir cartão digitado
UPDATE parametro_valor SET valor = '1' WHERE id_parametro = (SELECT id FROM parametro WHERE chave = '116');
```

Ao abrir o *SiTef Demonstração*, uma mensagem confirma a instalação.

## 9. PDV Omni

Pré-requisito [CI]: Windows 11 acima da versão 22. Em versões anteriores, use o documento "Error PDVOMNI".

### Instalação com BUS

1. Copie `buscorp.bat`, `Bus.Installer.Corporativo.Client.msi` e a pasta `AtivacaoTecnologica` para `C:\temp`.
2. Execute `BUSCORP.bat` como administrador e passe o **hostname** ao time do PDV Omni (ianara.rocha@totvs.com.br) para ativar no BUS.
3. Instale **três pacotes, nesta ordem**. Para cada um: copie o `.bpkg`, peça a ativação via BUS, reinicie o serviço **BUSagent** e aguarde a instalação automática.
   1. `TOTVSPREREQUISITOSPDVOMNI_1.0.51.0.bpkg` em `c:\temp\rollout\bus_corp`.
   2. `TOTVSPDVAgent_19.08.19.0.bpkg` em `c:\temp\rollout\bus_corp`.
   3. `TOTVSVAREJOPDVOMNI_3.7.189.0.bpkg` em `c:\temp\rollout\omnishop`.

### Pós-instalação

O banco PostgreSQL (`TotvsPDV`) é instalado junto. Abra o **pgAdmin4** (*Servers > PostgreSQL 12 > Databases > TotvsPDV*; usuário e senha `postgres`).

1. **Trocar para homologação:**

```sql
UPDATE parametro_valor SET valor = '1' WHERE id_parametro = (SELECT id FROM parametro WHERE chave = '2');
```

2. **Dados da loja (manual, a API está em construção).** No banco do WinThor, consulte `PCFILIAL` (razão social, fantasia, CGC, IE, IM, endereço, cidade, UF, CEP, telefone) da sua filial. No PDV, faça `UPDATE public.loja ... WHERE id = <filial>` com esses dados e `id_retaguarda`, `numero_loja` e `id_inquilino` da sua filial e inquilino. Valores fixos: `codigo_ibge='43'` e `codigo_municipio_ibge='4314902'`. Confira com `select * from loja;`.
3. **NFC-e:** em *Configurações do sistema*, ajuste Modelo Fiscal e Emissor Fiscal. Baixe do Drive do time o certificado `TOTVS_LARGE_82373077000171.pfx` para `C:\TotvsPDV\Resources\` e o arquivo `NFCEHomolog` para `C:\TotvsPDV`. CSC, token ID e senha do certificado estão no PDF original.
4. Se der **duplicidade na venda**, troque *Série NFC-e* e *Número NFC-e* por um número aleatório. Alguém pode estar usando o mesmo; é tentativa e erro.

### Problemas conhecidos [CI]

- **Erro de pagamento/NFC-e:** execute o script `Gravar pagamento_forma_modelo_fiscal` (Drive), confirme `NFCEHomolog` em `C:\TotvsPDV`, troque o Emissor Fiscal para *Fiscal Manager* e volte para *PDVOmni*, confira `codigo_ibge=43` e `codigo_municipio_ibge=4314902` na tabela `loja`, e mate o processo do PDV pelo Gerenciador de Tarefas.
- **Dados complementares de pagamento:** `select * from pagamento_dado_complementar;` deve ter os dados do fluxo WSH 21 (*Pagamento Dados Complementares*). O PDF cita um script da planilha *Ambiente Mississauga* como último recurso.
- **Atualizar o PDV:** documento do Google Docs citado no PDF original.

## 10. Servidor de faturamento (2099)

Com WinThor e WTA instalados, baixe o instalador **SERVIDORFATURAMENTO** pelo Bamboo: `http://alm.pcinformatica.com.br/rotina-viewer?rotina=SERVIDORFATURAMENTO&modulo=AUT20` [CI]. Na tela *Gerenciamento de Carga*, selecione o caixa e clique em *Atualizar Estruturas do Banco*. **A 2099 precisa estar ativa** para as vendas integrarem.

## 11. PDVSync

Peça o pacote ao DEV/QA do SYNC. Exige o PDV Omni instalado [CI].

1. Pegue o instalador no Drive Compartilhado, em *Linha Winthor Integração > UTIL > Instalação PDVSYNC*.
2. Instale **Node.js 16 ou superior** (por exemplo `https://nodejs.org/dist/v16.9.1/`) e **.NET 6.0**.
3. Extraia `PDVSync-Client-3.8.22.90.zip` em `C:\` (deve ficar `C:\PdvSync`) e execute `instala_servicos.bat` como administrador.
4. Em `services.msc`, os serviços **PDVSync** devem estar iniciados.
5. Confira as variáveis de ambiente `DOTNET_ENVIRONMENT`, `ASPNETCORE_ENVIRONMENT`, `LOGCENTRAL_LOGIN`, `LOGCENTRAL_SENHA` e `LOGCENTRAL_URL`; crie as que faltarem.
6. Em `C:\PdvSync\PDVSync.Client.Servico.Down\appSettings.Quality.json`, altere `RecebeDadosJson` para `SIM` (baixa via function, usada atualmente).
7. No banco do PDV, se `data_processamento` de `controle_realtime_db` estiver nulo, copie de `data_disponibilizacao`.
8. Peça o **inquilino** à equipe SYNC (veja a planilha do time) e confira no PDV: `select id_inquilino, * from loja;`.

## 12. Primeira venda e conferência

1. No PDV Omni: *Nova venda*, informe o produto, aplique o vendedor, *Pagar*, forma **Dinheiro**, valor, Enter. O PDF pede **15 vendas** para validar.
2. No banco do PDV: `select sincronizado_venda, v.* from venda v;`. `0` = pendente de envio; `1` = o SYNC já pegou; outro valor pode ser erro do SYNC.
3. Confira a integração no **WSH** (detalhes técnicos) e na rotina **1008**. O servidor de faturamento **2099** tem que estar ativo.

## 13. Atualização para o ambiente V3

- **PDVSync:** baixe e atualize os arquivos como no [item 11](#11-pdvsync), conforme a versão da tarefa do dev do PDV Sync.
- **PDV:** processo pelo BUS (URL, usuário e senha estão no PDF original). Informe o host da máquina e a versão ao Armando (armando.soares) e ative o BUS Agent. Também dá para pedir o pacote à Ianara pelo Drive.
- **2650:** se usar o ambiente *Develop*, atualize as URLs dos parâmetros pelo script SQL do Drive e peça o novo inquilino de Dev ao William (william.sombra), registrando-o na planilha *Ambiente Mississauga*.
- **Limpeza de carga dos fluxos**, nesta ordem: *Compartilhamento Master*, *Compartilhamento Lojas*, *Filiais Lojas*. Fluxos já homologados: Perfil, Rca, Status Retaguarda.
- **Problemas já vistos na V3** (ajustes de JOLT e pontos para o SYNC corrigir):
  - *Buscar Imposto NCM PDV*: nova obrigatoriedade de `chave` e `fonte`; segundo a Helen, o SYNC não deveria exigir.
  - *Buscar Usuário Operador*: a API exigiu `senha`, mas só era enviada `senhaCriptografada`.
  - *Buscar planos de pgto*: rejeita `numeroMaximoParcelas` zero, que no WinThor é válido (por exemplo dinheiro).
  - *Buscar tipos de cobrança*: sem `idRetaguardaFormaPagTroco` a API rejeita; o contorno foi enviar `TR` no `else` do JOLT.
  - API de clientes: falhas com `IdProfissionalRetaguarda` e com produto principal (violação de FK); os campos foram removidos para passar.
  - Parâmetro `{{URL_CONSULTA_VENDAS}}` aponta para `preVendaMensagens` e deveria ser `vendaMensagens`.

## 14. Perguntas rápidas: onde baixo…?

| O quê | Onde |
|-------|------|
| Instalador do WTA | `http://servicos.pcinformatica.com.br/instaladorwta` |
| Instalador do WSH | `http://servicos.pcinformatica.com.br/autoservico/instaladores/WSH/` (ou com o dev/QA do WSH) |
| Serviços `winthor-integracao-*` | Rotina 801 do WTA |
| Oracle 11g | Chamado em `atendimento-totvs.atlassian.net` (não se baixa) |
| SiTef Demo | Drive do time e artigo da Central de Atendimento `4422602030743`; token com renato.rodrigues@totvs.com.br |
| Portecle (certificados Java) | Drive do time (o certificado já vem na pasta) |
| PDV Omni (BUS, pacotes `.bpkg`) | Drive do time; ativação com ianara.rocha@totvs.com.br |
| Servidor de faturamento 2099 | Bamboo (`alm.pcinformatica.com.br`, rotina `SERVIDORFATURAMENTO`) |
| PDVSync | Drive Compartilhado, *Linha Winthor Integração > UTIL > Instalação PDVSYNC* |
| Node.js / .NET | `nodejs.org` (16+) / `dotnet.microsoft.com` (6.0) |
| Layouts do WSH | `github.com/totvs/winthor-smart-hub-layouts` (veja `docs/referencia-wsh-pdvsync.md`) |

## Lacunas: o que ainda falta nas fontes

Nada nos três PDFs explica o que segue; **não inventei os passos**.

1. **Nível de log (TRACE) no Karaf.** Estava como "trava" por engano; é *trace*. Está na seção [Nível de log do Karaf](#nível-de-log-do-karaf-trace-hub), mas **não vem dos PDFs**: vem dos documentos do próprio repositório. Falta confirmar caminhos e comandos no WTA do cliente.
2. **Apontar o Karaf para um banco específico.** O WTA guarda a conexão informada no instalador (usuário, senha, host, porta, alias ou TNS), mas os PDFs não dizem onde ela fica. Nos testes do Hub, ela está em `etc\br.com.pcsist.winthor.core.data.json`, com a senha cifrada. Trocar o banco editando esse arquivo **não foi testado**. Para o WSH, a resposta está em `dbConfig.properties` ([seção 5](#5-wsh-winthor-smart-hub)).
3. **Artigos da Central de Atendimento (seção Linha Winthor).** O acesso automatizado foi recusado. Se você colar o texto dos artigos sobre Karaf, trava e banco, eu os incorporo.
4. **Oracle 11g:** só há o processo de chamado, sem o passo a passo da instalação em si.
