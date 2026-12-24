# Ver o que muda num registro ou parâmetro entre dois bancos

- **Issue:** a criar (o arquivo ganha o número dela no nome)
- **Estado:** Entregue; falta validar entre duas bases WinThor
- **Autor:** @wanderalvess
- **Módulos:** Banco de Dados
- **Decisões relacionadas:** nenhuma

## Problema

"Funciona na base de teste e não funciona na do cliente" quase sempre é um parâmetro ou cadastro diferente. Para achar qual, a
pessoa abre a mesma consulta nas duas conexões e compara no olho, ou exporta as duas e usa outra ferramenta.

No olho não dá. Num Oracle 11g de teste do WinThor, em 2026-12-23:

- `PCPARAMFILIAL` tinha 8.937 linhas: 2.400 parâmetros em 10 filiais.
- `PCPRODUT` tinha 802 colunas; `PCCLIENT`, 601; `PCTRIBUT`, 536. Um registro só já não cabe na tela.
- 917 das 2.638 tabelas não tinham chave primária, 293 delas com linhas. Nelas o banco não diz qual linha corresponde a qual.

## Escopo

**Entra:**

- comparar **um registro**, a partir da linha da grade;
- comparar **uma tabela**, inteira ou filtrada, a partir da lateral;
- comparar entre duas conexões ou dentro da mesma (filial 1 com filial 2);
- gerar o SQL que iguala um lado ao outro, aberto no editor para a pessoa revisar;
- exportar as diferenças em CSV.

**Não entra:**

- **gravar.** O Hub só lê os dois bancos. O SQL gerado roda se a pessoa mandar, na aba da conexão, com as travas que já existem;
- **gerar DELETE.** Linha que só existe no destino é mostrada, e apagar fica com a pessoa;
- **bancos de tipos diferentes** (Oracle com PostgreSQL): datas, números e texto vazio não se equivalem, e a tela mostraria
  diferença onde não há;
- **estrutura e código** (colunas, índices, procedures): é outra comparação, com outra spec;
- **tool MCP:** fica para depois que o formato do resultado estabilizar com o uso.

## Como vai funcionar

**Abrir.** Na grade, botão direito na linha, **Comparar com outra base ou filial...**. Na lateral, o mesmo item no menu da tabela. A
janela ocupa quase toda a tela. À esquerda fica a origem, que é a conexão atual; à direita, o destino. Conexão de produção
aparece marcada.

**Escolher o que casa com o quê.**

- As linhas casam pela chave primária. Sem chave primária, a pessoa marca as colunas que identificam a linha. Se elas se repetirem em algum dos
  lados, a tela diz quantas vezes e não compara: casar no palpite inventaria diferença.
- Cada lado aceita um valor fixo por coluna da chave. Com `CODFILIAL` 1 na origem e 2 no destino, as linhas casam pelo resto da
  chave. É assim que se comparam filiais, na mesma base ou em bases que as numeram de outro jeito.

**Resultado de uma tabela.** Quatro números no topo, que também filtram a lista: **Diferentes**, **Só na origem**, **Só no
destino** e **Iguais**. Cada linha diferente mostra a chave e só as colunas que mudaram, com os dois valores lado a lado. Há
busca por chave, coluna e valor.

**Resultado de um registro.** Uma linha por coluna, com os dois valores e as diferentes primeiro. **Mostrar iguais** traz o resto.

**Ignorar coluna.** Data de alteração e usuário mudam sempre. A tela lista as colunas que mudaram, com a
quantidade de linhas; um clique ignora a coluna, os números são refeitos, e a escolha fica guardada por tabela nesta máquina.

**Gerar SQL.** A pessoa marca as linhas e clica em **Gerar SQL para o destino**. Abre uma aba na conexão de destino com UPDATE só das
colunas que mudaram e INSERT do que falta. Nada é executado. Em conexão de produção, a aba começa em commit manual, como hoje.

**Quando dá errado:**

| Situação | O que acontece |
| :--- | :--- |
| Um dos bancos não responde | Mostra qual lado falhou, o erro e como resolver; o outro lado não é descartado |
| A tabela não existe no destino | Diz isso, em vez de mostrar tudo como "só na origem" |
| As colunas não são as mesmas (versões diferentes) | Compara as comuns e lista as que só um lado tem |
| Passa do limite de linhas | Não compara um pedaço: diz o limite e pede um filtro |
| Coluna binária | Não é comparada, e a tela diz quais ficaram de fora |
| O destino é somente leitura | A comparação funciona; **Gerar SQL** explica que a conexão recusa gravação |

## Critérios de aceite

- [x] Dado um registro que difere em 3 de 600 colunas, quando comparo, então vejo as 3 primeiro, com os dois valores.
- [x] Dada uma tabela com linhas diferentes, só na origem, só no destino e iguais, então os quatro números batem com a contagem feita por SQL.
- [x] Dado `CODFILIAL` 1 na origem e 2 no destino, então o mesmo parâmetro casa entre as duas filiais.
- [x] Dada uma tabela sem chave primária e colunas escolhidas que se repetem, então a tela não compara e diz quais repetem.
- [x] Dada uma tabela acima do limite, então nenhum resultado parcial aparece.
- [x] Dada uma coluna que só existe num lado, então ela não conta como diferença e aparece na lista à parte.
- [x] Dada uma coluna ignorada, então os números mudam e a escolha continua ao reabrir a mesma tabela.
- [x] Dado o SQL gerado e executado no destino, quando comparo de novo, então as linhas marcadas aparecem como iguais.
- [x] Em nenhum momento a comparação envia ao banco um comando que não seja de leitura.
- [x] A tela ocupa a largura toda em 1660x930 e cabe em 1024x768, no claro e no escuro.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Contratos | Um canal IPC e uma rota REST novos, só leitura, em arquivos próprios (`databaseCompareApi`, `databaseCompareRoutes`). `config.json` não muda |
| Modo Web/Docker | Disponível, pela mesma rota |
| Segurança | Nome de coluna conferido no catálogo antes de entrar no SQL; valor de filtro conferido pelo tipo da coluna e escapado. Senha resolvida no serviço, pelo id da conexão |
| Sistemas externos em que grava | Nenhum |
| Métrica de uso | Conta comparações feitas, sem tabela, coluna ou valor |
| Central de Ajuda | Card e FAQ do Banco de Dados e o tour da página |

A comparação roda no serviço, não na tela: ele lê os dois lados ao mesmo tempo e devolve só as diferenças. O limite é de 50 mil
linhas ou 2 milhões de valores por lado, o que vier antes: medido com 800 colunas, 2 milhões ocuparam uns 600 MB, e o dobro
passou de 1 GB. Numa tabela de 800 colunas isso dá 2.500 linhas.

## Entregas

1. Serviço de comparação, com a lógica de casar e comparar em função pura e testes, IPC e REST.
2. Janela para um registro e para uma tabela, com filtro por lado, ignorar coluna e exportação.
3. **Gerar SQL para o destino**, Ajuda, tour e métrica.

## Validação

Os testes cobrem casar linhas, chave repetida, colunas diferentes, limite, valores nulos e o SQL gerado. A tela é conferida no
aplicativo com dois bancos simulados. **No sistema real**, em 2026-12-23, os números de duas filiais de
`PCPARAMFILIAL` no Oracle 11g de teste bateram com a contagem feita por SQL (159 diferentes, 707 só na origem, 398 iguais).

Em PostgreSQL 16 e MySQL 8.4 reais, entre dois bancos e com todos os tipos comuns, o SQL gerado foi executado no destino e a nova comparação
não achou diferença. Os testes ficam em `databaseCompare.equalize.integration.test.ts`. O Hub lê data e hora até o milissegundo: diferença só
nos microssegundos não aparece.

Falta comparar duas bases WinThor, que precisa de um segundo Oracle.

## Perguntas em aberto

Nenhuma que mude o escopo. As escolhas acima (só ler, não gerar DELETE, não comparar tipos diferentes) são aceitas junto com a spec.
