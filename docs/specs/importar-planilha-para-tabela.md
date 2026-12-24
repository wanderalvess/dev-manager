# Importar CSV ou Excel para uma tabela

- **Issue:** a criar (o arquivo ganha o número dela no nome)
- **Estado:** Entregue
- **Autor:** @wanderalvess
- **Módulos:** Banco de Dados
- **Decisões relacionadas:** nenhuma

## Problema

Carregar uma planilha numa tabela hoje é montar os `INSERT` com fórmula no Excel ou abrir outra ferramenta. Os erros se repetem:
vírgula decimal, data em dia/mês, acento quebrado e uma linha recusada no meio, com metade já gravada.

## Escopo

**Entra:**

- arquivos `.csv`, `.txt` e `.xlsx`, escolhidos ou arrastados;
- colunas do arquivo ligadas às da tabela, sozinhas pelo nome e ajustáveis;
- valor fixo para coluna obrigatória que não está no arquivo;
- conferência de todas as linhas antes de gravar;
- gravação em uma transação só: ou entra tudo, ou não entra nada;
- abrir os `INSERT` no editor, para conferir ou guardar.

**Não entra:**

- **atualizar registro que já existe:** a linha repetida aparece como erro;
- **criar a tabela a partir do arquivo;**
- **`.xls` antigo e `.ods`:** a tela pede para salvar como `.xlsx`;
- **arquivos acima de 20 MB ou 50 mil linhas:** para isso existem o SQL*Loader e o Data Pump;
- **colunas binárias;**
- **tool MCP:** gravar em massa por um assistente pede outra conversa.

## Como vai funcionar

**Abrir.** Na lateral, botão direito na tabela e **Importar CSV ou Excel...**.

**Ler.** O arquivo é lido na própria tela e não sai da máquina. No CSV, o Hub descobre o separador e se o texto está em UTF-8 ou no
padrão antigo do Windows. O separador decimal vem sugerido e pode ser trocado, porque `1.234` é ambíguo. No Excel, número e data
chegam prontos, e dá para escolher a aba.

**Ligar as colunas.** Cada coluna do arquivo mostra um exemplo e a coluna da tabela onde vai entrar. O nome não precisa bater em
maiúscula, acento ou espaço, e o comentário da coluna também serve. Obrigatória que ficou de fora aparece à parte e aceita um valor
fixo. É só aviso: no WinThor, muitas são preenchidas por trigger.

**Conferir.** A prévia mostra o valor como vai para o banco. Texto onde cabe número, data que não existe e texto maior que a coluna
aparecem com a linha do arquivo, e o botão de importar só libera sem eles. Célula vazia vira `NULL`.

**Gravar.** Antes, uma confirmação com a quantidade, a tabela e a conexão. Durante, o progresso e o botão de parar, que desfaz tudo. Se
outra sessão estiver segurando a tabela, o Oracle não atende ao cancelamento: a tela sai da espera em 4 segundos e avisa, e a sessão
termina depois, sem gravar.

**Quando dá errado.** O que só o banco sabe, como chave repetida ou cadastro que falta, volta com a linha do arquivo e a mensagem,
até 50 de uma vez. Nada fica gravado.

## Critérios de aceite

- [x] Dado um CSV com `;`, acento no padrão do Windows e vírgula decimal, quando importo, então texto e número entram certos.
- [x] Dado um `.xlsx` com data e número, quando importo, então a data entra com o dia e a hora certos, e o número sem perder casas.
- [x] Dada uma célula com `=1+1` ou `'); DROP TABLE X; --`, quando importo, então ela entra como texto.
- [x] Dado um número inválido na linha 14, quando confiro, então a tela aponta a linha 14 e não deixa importar.
- [x] Dada uma chave repetida entre 1.000 linhas, quando importo, então a linha recusada aparece com o número e nada é gravado.
- [x] Dada uma importação em andamento, quando clico em **Parar**, então nada fica gravado.
- [x] Dada uma coluna obrigatória fora do arquivo, quando informo um valor fixo, então todas as linhas entram com ele.
- [x] Dada uma conexão somente leitura, quando abro a importação, então não dá para gravar, mas dá para abrir os `INSERT`.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Contratos | IPC `db:session-insert-rows`; REST `POST /api/db/session/insert-rows` |
| Dependências | Nenhuma nova: o `.xlsx` é lido com o descompactador do próprio navegador |
| Modo Web/Docker e MCP | Disponível na Web; sem tool MCP |
| Segurança | No Oracle os valores vão como bind; nos outros, pelo mesmo escape do formulário. O tamanho descompactado do `.xlsx` tem limite |
| Sistemas externos em que grava | `INSERT` no banco, com confirmação, trava de somente leitura e auditoria |
| Métrica de uso e Central de Ajuda | Sem métrica, porque a gravação vai em lotes e cada um contaria; card, pergunta frequente e tour atualizados |

## Entregas

1. Leitura dos arquivos, ligação das colunas, conferência e gravação, num PR só.

## Validação

Num Oracle 26ai descartável, com o serviço e o aplicativo de verdade, em tema claro e escuro: CSV e `.xlsx` salvos pelo WPS Office, chave
repetida na linha 701 de 1.000, 50 mil linhas em cerca de 30 segundos, parar no meio e parar com a tabela presa por outra sessão. Os testes
ficam em `databaseImport.oracle.integration.test.ts`.

O arquivo real mostrou que o WPS marca data com um formato regional (58) que o arquivo não descreve; o leitor passou a reconhecer.

Em PostgreSQL 16 e MySQL 8.4 reais, com o serviço: cada tipo de coluna, texto que parece SQL, linhas recusadas em 500 e parar com a tabela
presa, que nesses dois interrompe o comando de verdade. Os testes ficam em `databaseImport.multirow.integration.test.ts`.

Falta conferir no Oracle 11g e com um arquivo salvo pelo Microsoft Excel.

## Perguntas em aberto

Nenhuma.
