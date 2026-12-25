# Abrir a rotina e saber se ela abriu

- **Issue:** a criar (o arquivo ganha o número dela no nome)
- **Estado:** Em andamento; falta validar com WTA, banco e WinThor Start ligados
- **Autor:** a definir
- **Módulos:** Catálogo de Rotinas
- **Decisões relacionadas:** [0006](../decisions/0006-ambiente-winthor-local-no-windows.md)

## Problema

O Hub pede ao WinThor Start para abrir a rotina e mostra a resposta do pedido, não o que aconteceu depois. Num
`WStart.log` real (2024 a 2026), com 201 pedidos:

| Desfecho | Pedidos |
| :--- | ---: |
| Abriu | 64 |
| Dependências do banco desatualizadas | 71 |
| Sem desfecho no log | 26 |
| Erro interno do WinThor Start (access violation) | 17 |
| Parâmetros de sessão faltando | 14 |
| Conexão com o Oracle caiu | 5 |
| Diretório de rede inválido | 4 |

- Sem o WinThor Start, um `.PC` sem `.EXE` ao lado não abre, e a tela não oferece a instalação.
- O pedido expira em 8 segundos; 6 das 64 aberturas do log passaram disso.
- `RoutinesService` escreve no console o payload da sessão, que leva token e senha do banco, e a resposta inteira.

## Escopo

**Entra:** trilha de etapas no detalhe da rotina, conferência do WinThor Start, leitura do `WStart.log`, "Como resolver"
por tipo de falha, instalador do WinThor Start pelo WTA e a retirada dos segredos do log.

**Não entra:** instalar a pasta do WinThor (outra spec), abrir pelo `PCINF000.EXE` (não foi achado parâmetro para
isso) e corrigir as falhas internas do WinThor Start.

## Como vai funcionar

**Trilha.** O detalhe mostra quatro etapas: Sessão no WTA, Banco, WinThor Start e Rotina. A etapa que falhou fica marcada
e o "Como resolver" aparece logo abaixo, no lugar da faixa no topo da página.

**WinThor Start.** `GET http://localhost:9195/datasnap/rest/TServicos/GetVersao` diz se ele responde. Sem resposta, a tela
oferece `<WTA>/winthor/launcher/v1/winthor-start.exe`, que abre no navegador. A pessoa baixa e segue as telas do instalador.

**Desfecho.** O Hub guarda o tamanho do `C:\WinThor\Spool\WStart\WStart.log` antes do pedido e lê só o que entrou depois
para aquela rotina. O arquivo está em Latin-1. Sem o log ou sem desfecho, a tela diz "pedido enviado", nunca "aberta".

| No log | O que a tela sugere |
| :--- | :--- |
| `Rotina foi carregada` | O programa iniciou: a janela diz o resto (abaixo) |
| `dependências desatualizadas` | Ir para Objetos de banco (814) com os itens |
| `Não é possível utilizar o arquivo` | Fechar a rotina e tentar de novo; se repetir, trocar a versão |
| `Parâmetros necessários faltando` | Entrar de novo no WTA |
| `diretório de rede é inválido` | Conferir a pasta do WinThor configurada no WTA |
| `Invalid Oracle Home` | Falta o Oracle Client de 32 bits: pedir por chamado, com o texto pronto |
| `ORA-` | Conferir se o banco responde |
| `Access violation` | Reiniciar o WinThor Start e tentar de novo |

**Janela.** `Rotina foi carregada` sai antes de a rotina mostrar qualquer coisa. O Hub acompanha por até 15 segundos o
`PCSIS<código>.EXE` iniciado depois do pedido, só lendo as janelas dele:

| O que aparece | O que a tela diz |
| :--- | :--- |
| Janela comum, por 1,5 segundo | Aberta, com o tempo |
| Aviso (`TMessageForm` do Delphi ou caixa do Windows) | Parou num aviso, com o título; o texto do Delphi não é legível de fora |
| Erro do Windows por falta de DLL, com o programa 3 segundos sem criar janela | O arquivo que falta e o texto do chamado |
| O programa encerrou | Iniciou e fechou em seguida |
| Nada a tempo, ou não deu para ler | Iniciada, janela não confirmada |

Aviso de "Acesso não permitido" (PC-0007 e PC-0120) é a falta da view `SYS.V_$SESS_INFO`, que a rotina 500 cria. O Hub só
mostra o caminho: a view faz parte do controle de acesso do WinThor, e ele não a recria. Com a view criada, um banco novo
ainda para no PC-0060 (o ID do banco não é o registrado), que só a ativação da licença resolve. Conferido em 2026-12-25.

**Tempo.** A espera passa a acompanhar o log, com limite de 55 segundos (abaixo dos 60 do cliente MCP). Enquanto espera, a tela não repete o pedido.

## Como saber que está pronto

- [x] Nenhum log do Hub contém token, senha ou o payload da sessão (teste automatizado).
- [x] Cada linha da tabela acima tem teste com trecho de log sem dados reais.
- [x] Sem o WinThor Start, a tela explica e oferece o instalador.
- [x] A trilha foi conferida no claro, no escuro e em cerca de 1660x930.
- [ ] Uma rotina real abriu pelo Hub com WTA, banco e WinThor Start ligados.

## A confirmar numa máquina com tudo ligado

- ~~O formato da resposta do `GetVersao`~~: `{"status":"OK","msg":"6.0.0.0"}` (2026-12-24).
- ~~Se o link do instalador funciona sem sessão do WTA~~: funciona, mas dá 404 por alguns segundos depois que o login sobe.
- Se o WinThor Start responde ao pedido antes ou depois de carregar a rotina.
