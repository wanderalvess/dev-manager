# Quem não conhece o PDV reproduz à mão um cenário do TestComplete

- **Issue:** [#273](https://github.com/wanderalvess/dev-manager/issues/273)
- **Estado:** Em andamento (aceita em 2026-12-23, no merge do #274)
- **Autor:** @wanderalvess
- **Módulos:** TestComplete
- **Decisões relacionadas:** nenhuma

## Problema

Quem começa em QA precisa reproduzir à mão um cenário da automação e não sabe as teclas do PDV, o que a automação muda no
banco nem o que conferir no fim. A resposta está espalhada em scripts DelphiScript, no plano de testes e em planilhas.

Os QAs contornam com uma ferramenta própria em Python, que monta uma página por cenário. Ela tem três problemas:

- cada pessoa instala o Python, ajusta caminhos num arquivo e gera tudo de novo quando os projetos mudam;
- a página manda rodar em **Antes de começar** também os comandos que a automação só executa no fim, para desfazer a
  preparação. Quem segue a ordem desfaz tudo antes da venda e testa outra regra;
- trecho do script que ela não entende some da página sem aviso.

## Escopo

**Entra:**

- informar as pastas dos projetos, por rotina, e ver a lista de cenários do plano de testes;
- ver o passo a passo de um cenário em linguagem simples, com os SQLs preenchidos e o arquivo e a linha de origem;
- buscar e filtrar os cenários, e montar um roteiro com vários;
- exportar um cenário ou um roteiro em HTML e Markdown;
- rodar o SELECT da conferência e comparar o obtido com o esperado;
- ir da falha de um log para o passo a passo do cenário.

**Não entra:**

- **executar UPDATE, DELETE ou INSERT:** ficam só para copiar;
- **executar o script:** o Hub lê o texto e monta os passos, sem rodar nada do projeto;
- **pasta compartilhada da squad:** com os projetos na máquina, cada pessoa vê sempre a versão atual. Para quem não tem os
  projetos, vale o HTML exportado;
- **rodar SQL em Firebird:** o Hub não conecta nesse banco. O SQL fica para copiar;
- **últimas execuções do cenário**, que está nas telas desenhadas: depois que a ligação com os logs estiver em uso;
- **Zephyr e tool MCP**, pelos mesmos motivos da [spec do comparador](263-comparar-logs-testcomplete.md).

## Como vai funcionar

O módulo passa a ter três abas: **Comparar logs**, **Passo a passo** e **Configurações**.

**Primeiro uso.** Em **Configurações**, o QA escolhe a pasta de cada projeto e diz de qual rotina ela é. Uma rotina pode ter
várias pastas. A lista de cenários aparece em seguida, a partir do plano de testes. Não há botão de gerar: o passo a passo é
montado ao abrir, então um `git pull` já vale na próxima abertura.

**Biblioteca.** O Hub lê os cenários em segundo plano para mostrar quantidade de passos, tabelas conferidas e se o cenário
altera o banco, e só relê o que mudou. Dá para buscar por número, nome, tabela ou planilha, e filtrar por rotina, projeto,
pasta do plano, habilitados e os que alteram o banco. Marcando vários, **Ver selecionados** monta o roteiro na ordem escolhida.

**Passo a passo do cenário.** Os passos seguem sempre a ordem da automação, cortada em quatro partes:

1. **Antes de começar:** do início até o último comando que altera o banco antes da primeira conferência. Cada comando vem
   com o SELECT para anotar o valor atual.
2. **Na tela:** teclas, campos e botões. Passos iguais em seguida viram um só, com os itens numa tabela.
3. **Conferir no banco:** o SELECT da automação e os valores esperados, inteiros. Campos zerados ficam recolhidos.
4. **Voltar ao normal:** o que vem depois da última conferência, com o aviso de não rodar antes da venda e de usar o valor
   anotado, se era outro.

Cenário sem conferência aparece numa sequência só, com um aviso, porque não há como saber onde a preparação termina.

O campo aparece com um **nome simples** sugerido a partir do script e, ao lado, o nome técnico, porque o técnico pode enganar.
As correções ficam em **Configurações**, nesta máquina. **Mostrar detalhes técnicos** traz procedimento, arquivo e linha.

Valor que a automação só calcula na hora, como o número do caixa, vira um campo no alto da página, que preenche todos os SQLs.

**Rodar e comparar.** Em **Configurações**, cada conexão citada no projeto pode ser ligada a uma conexão Oracle ou PostgreSQL do
Hub. Com a ligação feita e os valores preenchidos, o botão roda o SELECT e mostra esperado x obtido, campo a campo.

**Da falha ao passo a passo.** No resultado de um log, cada falha ganha **Ver passo a passo**. Na primeira vez, o Hub
sugere a rotina daquela suíte e a pessoa confirma.

**Quando dá errado:**

| Situação | O que acontece |
| :--- | :--- |
| Pasta não existe ou não é um projeto do TestComplete | A linha dela diz o motivo; as outras pastas continuam |
| Planilha ou aba não encontrada, ou arquivo corrompido | O passo aparece com o valor marcado como não encontrado e o motivo |
| Ação dentro de uma condição que só se resolve na execução | Aparece com **(se aparecer)** ou com a condição, e não como certa |
| Trecho do script que o Hub não sabe ler | O passo mostra **trecho não lido**, com arquivo e linha |
| SQL com valor por preencher | **Rodar e comparar** fica desativado e diz qual valor falta |
| Mesmo cenário em mais de uma pasta ou área | Cada um é uma linha, com o projeto e a área |

## Critérios de aceite

- [ ] Dado um projeto, quando abro um cenário, então passos, valores e SQLs batem com os da ferramenta em Python, fora as
      diferenças de propósito, listadas em **Validação**.
- [ ] Dado um cenário que muda um parâmetro e o devolve no fim, quando o abro, então o comando que devolve aparece só em
      **Voltar ao normal**.
- [ ] Dado um script com um trecho que o Hub não lê, quando abro o cenário, então a página diz o arquivo e a linha.
- [ ] Dado um script alterado, quando reabro o cenário, então vejo a versão nova sem gerar nada.
- [ ] Dado um projeto com 2.000 cenários, quando a biblioteca está sendo lida, então a janela continua respondendo.
- [ ] Dada uma planilha corrompida, quando a biblioteca é lida, então só os cenários dela mostram erro.
- [ ] Dado um SQL que altera dados, então não existe botão que o execute, e **Rodar e comparar** recusa o que não for SELECT.
- [ ] Dado um arquivo de conexões com senha, quando uso qualquer tela ou exporto, então a senha não aparece na tela, no
      arquivo exportado, no `config.json` nem nos registros.
- [ ] Dado o HTML exportado, quando abro sem internet, então ele aparece completo, e texto do script com HTML aparece como texto.
- [ ] Os arquivos dos projetos não são alterados em nenhum momento.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Contratos | `config.json` ganha um campo opcional com pastas, ligações de conexão, valores e nomes simples. O resumo da biblioteca fica em arquivo próprio na pasta de dados. O JSON de uso ganha uma ação, sem mudar o formato |
| Modo Web/Docker | Não disponível: o servidor não enxerga os projetos da máquina do usuário. A tela explica |
| Segurança | Lê só dentro das pastas escolhidas. Do arquivo de conexões do projeto, guarda o endereço do banco e o usuário; a senha é descartada na leitura |
| Segurança de **Rodar e comparar** | Usa a conexão já cadastrada no Hub e a trava de somente leitura que ele já tem. Só roda com clique, um SELECT por vez e com limite de linhas. A trava olha o tipo do comando: um SELECT que chame uma função com efeito colateral passa, e a garantia total é um usuário de banco só de leitura |
| Sistemas externos em que grava | Nenhum |
| Dependências | Nenhuma nova. As planilhas são `.xls` antigas, e a biblioteca mais usada para elas tem duas falhas graves sem correção no npm ([CVE-2023-30533](https://github.com/advisories/GHSA-4r6h-8v6p-xvw6) e [CVE-2024-22363](https://github.com/advisories/GHSA-5pgg-2g8v-p4x9)). O Hub terá um leitor próprio, só de valores de células |
| Métrica de uso e Central de Ajuda | Conta os cenários abertos, sem nome de projeto nem de cenário. Card do módulo e FAQ |

Nome de rotina, base, caminho e conexão vem sempre dos projetos ou da configuração, nunca do código: o repositório é público.

## Entregas

1. **Leitura.** Scripts, plano de testes, planilhas e conexões viram os passos de um cenário, em funções puras com teste. Sem
   tela, inofensivo sozinho.
2. **Passo a passo de um cenário.** As abas, as pastas em Configurações, a lista com busca e a página com as quatro partes.
3. **Biblioteca e roteiro.** Leitura em segundo plano, filtros e **Ver selecionados**.
4. **Exportar** cenário e roteiro em HTML e Markdown.
5. **Rodar e comparar**, com a ligação das conexões.
6. **Ver passo a passo** a partir da falha de um log.

As telas foram desenhadas e estão em revisão com os QAs. Ajuste de texto ou de disposição entra na entrega em andamento;
mudança de escopo volta para esta spec.

## Validação

- **Automática:** um projeto fabricado, com scripts, plano, planilhas `.xls` e arquivo de conexões com senha falsa, cobrindo
  cada linha da tabela de erros e a ordem das quatro partes.
- **Real:** comparar com a ferramenta em Python nos projetos de verdade, cenário a cenário: passos, tabelas conferidas e se
  altera o banco. Depende de um QA com os projetos na máquina. Até isso acontecer, a validação é **simulada**.

**Diferenças de propósito.** A ordem das partes, os valores que a ferramenta em Python corta e o que ela erra ou perde sem
avisar, achado ao escrever a entrega 1:

- num `Exit` que pode não acontecer, ela para de ler o procedimento; de uma condição incerta, só mostra o primeiro lado;
- ignora `case`, `with`, `finally`, `DDT.ExcelDriver`, o objeto da tela guardado em variável ou recebido por parâmetro e a
  ação escrita direto no cenário;
- mostra uma vez só o que está num laço contado, como `for i := 1 to 3`;
- tira as aspas de `QuotedStr` e, em `StrToInt(a) + 1`, junta os textos em vez de somar: o SQL sai errado;
- mostra data, verdadeiro ou falso e erro de fórmula da planilha pelo código interno do Excel, como `46001`;
- quando o cenário chama uma função só para descobrir um valor, como o número do caixa, deixa o passo vazio. O Hub mostra
  a consulta.

O maior risco é o script usar construções que o projeto fabricado não tem. A comparação real viria no fim da entrega 2, antes
de a biblioteca ser construída. Em 2026-12-23 o mantenedor decidiu seguir com as entregas e testar depois: até lá, a validação
continua **simulada**.

## Perguntas em aberto

Nenhuma muda o escopo. Todas para os QAs:

1. Há cenário que não segue a ordem preparar, vender, conferir e desfazer?
2. Além do número do caixa, que outro valor vocês trocam à mão nos SQLs?
3. Quem revisa os nomes simples dos campos?
4. Quanto tempo leva hoje para entender e reproduzir um cenário sem a ferramenta? É a base da métrica de tempo economizado.
