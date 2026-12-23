# O QA vê o que quebrou na automação do TestComplete sem instalar nada

- **Issue:** [#263](https://github.com/wanderalvess/dev-manager/issues/263)
- **Estado:** Entregue; falta validar a comparação com dois logs reais
- **Autor:** @wanderalvess
- **Módulos:** TestComplete (novo, em Qualidade)
- **Decisões relacionadas:** nenhuma

## Problema

Uma suíte do TestComplete roda por horas e termina com dezenas de falhas. O log exportado (`.mht`) lista os erros um a um,
abre em branco no Chrome e no Edge e não responde o que o QA precisa saber: onde as falhas se concentram, quantas têm a
mesma causa e o que mudou desde a última execução.

Os QAs contornaram isso com uma ferramenta própria em Python. Ela funciona, mas cada pessoa precisa instalar o Python e a
ferramenta, e há dois defeitos: cenários com o mesmo nome em áreas diferentes se misturam na comparação, e valores longos
aparecem cortados no relatório.

## Escopo

**Entra:**

- analisar um log ou comparar dois ou mais da mesma suíte;
- ver aprovação, falhas por área, causas, combinações de campos e onde está a concentração;
- ver o que passou a falhar e o que voltou a aprovar entre execuções;
- exportar em HTML, Markdown e JSON;
- reabrir comparações recentes e abrir o log original no navegador.

**Não entra:**

- **passo a passo dos cenários**, a outra ferramenta dos QAs: terá issue e spec próprias. Até lá, a aba e o botão **Ver
  passo a passo** não aparecem;
- **aba Configurações**: quase tudo nela é do passo a passo. As preferências do comparador ficam na própria tela;
- **abrir `.zip` e `.7z`**: continua sendo preciso descompactar antes;
- **cenários do plano que nem rodaram**: o log só traz o que rodou;
- **Zephyr**: os cenários automatizados não citam o caso de teste correspondente;
- **tool MCP**: fica para depois que o formato do resultado estabilizar com o uso.

## Como vai funcionar

Em **Qualidade › TestComplete**, o QA arrasta os `.mht` ou usa **Escolher arquivos** ou **Escolher uma pasta**. A lista
mostra suíte, início e máquina de cada log, na ordem da data gravada nele, e não do nome do arquivo. Com um log, o botão é
**Analisar execução**; com dois ou mais, **Comparar execuções**.

**Resultado de uma execução:**

- **Resumo:** aprovação, falhas, alertas e duração.
- **Resultado por área:** as áreas com mais falhas primeiro. Área são os primeiros níveis da árvore do log: 3 por padrão,
  com opção de trocar na tela.
- **Onde está a concentração:** áreas, conjuntos de campos e falhas que pararam antes da validação. Clicar filtra a lista.
- **Causas:** campos com valor diferente do esperado, com exemplos inteiros, e os outros erros (tela, objeto, script).
- **Cenários com falha:** lista completa, com filtro.

**Com dois ou mais logs**, os blocos acima mostram a última execução e a tela inclui a evolução da aprovação e, para cada par
seguido, os cenários que passaram a aprovar, passaram a falhar, entraram e saíram.

**Como um cenário é reconhecido em duas execuções:** pela área e pelo nome. Se mudou de área, vale o nome, desde que ele seja
único entre os que sobraram nos dois logs. Nome repetido nunca é comparado no palpite.

**Exportar** grava na pasta dos logs ou em outra escolhida, e pergunta antes de substituir um arquivo. A tela avisa que o
arquivo leva nome de máquina, de usuário e valores do banco de testes.

**Comparações recentes** guarda nesta máquina os 20 últimos resultados, sem copiar o `.mht`, com **Apagar todas**.

**Quando dá errado:**

| Situação | O que acontece |
| :--- | :--- |
| Arquivo não é log do TestComplete, ou está incompleto | A linha dele diz o motivo e como exportar de novo; os outros continuam |
| Logs de suítes diferentes | Aviso com os nomes; a comparação continua liberada |
| Mesmo arquivo escolhido duas vezes | Entra uma vez só |
| Log sem nenhum cenário | A tela diz isso, em vez de mostrar 0% de aprovação |
| `.mht` movido ou apagado depois | O resultado guardado abre; só **Abrir log completo** fica indisponível, com o motivo |

## Critérios de aceite

- [ ] Dado um log sem nomes repetidos, quando clico em **Analisar execução**, então totais, áreas, causas e combinações
      batem com os da ferramenta em Python para o mesmo arquivo.
- [ ] Dados dois logs da mesma suíte sem nomes repetidos, quando comparo, então as listas do que mudou batem com as dela.
- [ ] Dados dois cenários com o mesmo nome em áreas diferentes, quando só um muda de resultado, então só ele aparece.
- [ ] Dado um valor esperado ou gravado longo, quando abro o resultado, então consigo ler o valor inteiro.
- [ ] Dado um arquivo inválido entre válidos, quando adiciono todos, então só ele mostra erro.
- [ ] Dado um log de 150 MB, quando ele está sendo lido, então a janela continua respondendo e mostra o andamento.
- [ ] Dado o relatório HTML exportado, quando abro sem internet, então ele aparece completo.
- [ ] Dado um texto do log com HTML ou script, quando vejo a tela ou o HTML exportado, então ele aparece como texto.
- [ ] Dado um resultado guardado, quando o reabro, então ele abre sem ler os logs de novo.
- [ ] Os arquivos `.mht` não são alterados em nenhum momento.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Contratos | `config.json` não muda: os resultados guardados ficam em arquivo próprio na pasta de dados. O JSON de uso ganha uma ação, sem mudar o formato |
| Modo Web/Docker | Não disponível: o servidor não enxerga os arquivos da máquina do usuário. A tela explica |
| Segurança | Lê caminho escolhido pelo usuário, só `.mht`. O conteúdo é lido como dado, nunca executado pelo Hub |
| Segurança de **Abrir log completo** | O navegador executa os scripts do log. O Hub o serve só em `127.0.0.1`, em porta própria, sem acesso à API do Hub, e encerra ao fechar |
| Sistemas externos em que grava | Nenhum |
| Dependências | Nenhuma nova |
| Métrica de uso e Central de Ajuda | Conta as análises feitas, sem nome de suíte nem caminho. Card do módulo e FAQ sobre exportar o log |

## Entregas

1. **Leitura e análise.** Funções puras com teste em `src/shared/`; a leitura do arquivo fica em
   `src/main/services/testcomplete/`. Sem tela, inofensivo sozinho.
2. **Tela.** Escolha dos logs, resultado de uma execução e comparação, com menu, mapa de módulos, Ajuda, métrica e novidade.
3. **Exportar** em HTML, Markdown e JSON.
4. **Comparações recentes e Abrir log completo.**

As telas foram desenhadas e estão em revisão com os QAs. Ajuste de texto ou de disposição entra na entrega em andamento;
mudança de escopo volta para esta spec.

## Validação

- **Automática:** logs fabricados cobrindo nomes repetidos, cenário que mudou de área, arquivo incompleto, valores longos,
  acentos e as duas codificações que o `.mht` usa (base64 e quoted-printable).
- **Real:** conferir com `.mht` de verdade contra o relatório da ferramenta em Python.
  - Análise de um log: conferida no [#268](https://github.com/wanderalvess/dev-manager/pull/268), com o JSON idêntico ao dela.
  - Comparação: **simulada**, só com logs fabricados. Depende dos QAs, que têm os logs: são precisos dois da mesma suíte.

## Perguntas em aberto

Nenhuma muda o escopo:

1. Quanto tempo o QA leva hoje para fazer essa análise à mão? É a base da métrica de tempo economizado. Sem resposta, o
   valor fica marcado como estimativa. (QAs)
2. "Cobertura", no pedido dos QAs, é a aprovação por área ou saber o que do plano não rodou? A primeira já está aqui; a
   segunda vira outra issue. (QAs)
