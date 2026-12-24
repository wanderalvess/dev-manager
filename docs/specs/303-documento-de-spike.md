# O resultado de um Spike sai num documento padrão, com a conclusão na frente

- **Issue:** [#303](https://github.com/wanderalvess/dev-manager/issues/303)
- **Estado:** Em andamento (desenvolvida no mesmo PR da spec; o aceite é o merge)
- **Autor:** @wanderalvess
- **Módulos:** Evidências
- **Decisões relacionadas:** nenhuma

## Problema

Ao terminar um Spike, o dev entrega um documento que serve de evidência do estudo e de insumo para o PO e o SME decidirem.
Hoje esse documento é montado à mão no Word, a partir de um modelo, e cada um sai com uma estrutura diferente: os três
exemplos que temos compartilham só a capa e o sumário.

Um caso real recente mostra o que isso custa. Havia dezenas de testes e achados registrados, mas a resposta escrita para
a issue:

- não respondia nenhum dos quatro pontos de validação que a issue pedia;
- misturava o que foi conferido no banco, o que só apareceu na resposta da API e o que veio de leitura de código;
- trazia uma mudança que pede decisão do PO (o padrão de um parâmetro) numa linha no meio do contexto;
- obrigava o leitor a chegar ao fim para saber o resultado.

O material desse caso fica na máquina do autor, fora do repositório, que é público.

## Escopo

**Entra:**

- criar um documento de Spike a partir de uma issue do Jira, ligado a uma sessão de evidência;
- preencher as seções na tela e ver quais faltam;
- registrar, quando houver, as dúvidas que a issue pediu para responder e a situação de cada resposta;
- registrar cada achado com o quanto está provado e com as evidências que o sustentam;
- gerar o documento em HTML e PDF, com o resumo da conclusão antes das análises;
- publicar na issue do Jira, como anexo e comentário;
- montar o rascunho pelo assistente, via MCP.

**Não entra:**

- **motor único de documentos:** virá depois, para os outros documentos padrão. Aqui as seções do Spike ficam como dado
  num arquivo só, para a troca ser simples;
- **outros documentos padrão:** ainda não temos os modelos;
- **arquivo Word (.docx):** o PDF basta para o PO e o SME. O Word pediria dependência nova e fidelidade ao modelo;
- **guardar os documentos num lugar comum:** cada pessoa guarda os seus, na própria máquina, na pasta de evidências;
- **criar issues a partir dos próximos passos:** o documento lista o que deve virar issue, e a criação segue manual;
- **novo tipo de sessão de evidência:** a sessão continua `dev` ou `qa`. O Spike é um documento que aponta para ela;
- **indexar o Spike na Documentação Semântica:** vale avaliar depois de haver alguns publicados.

## Como vai funcionar

Em **Evidências**, a lista ganha a aba **Spikes** e o botão **Novo Spike**. O dev informa a issue; o Hub busca título,
descrição e horas no Jira e cria o documento com uma sessão de evidência ligada a ele. Sem Jira configurado, os campos
ficam para preencher à mão.

**A tela** ocupa a largura toda, em quatro partes:

- **Resumo da conclusão**, no alto e sempre visível: veredito, a conclusão em uma frase, as dúvidas da issue com a
  situação de cada uma e o que precisa de decisão, separado por quem decide. O botão **Propor resumo pelas conclusões**
  preenche a partir dos achados; o dev revisa.
- **Seções**, à esquerda, com o estado de cada uma (pronta, incompleta, falta preencher).
- **Editor** da seção escolhida, ao centro.
- **Evidências da sessão**, à direita: os passos capturados como hoje. O dev marca quais entram no documento e liga cada
  um a um achado.

**Dúvidas da issue.** Campo opcional, preenchido à mão: uma linha por dúvida, com a situação (respondida, parcial, não
verificada) e a resposta curta. Nem todo Spike tem dúvidas listadas; sem nenhuma, o bloco não aparece no documento. O
assistente pode propor a lista a partir da descrição da issue.

**Veredito:** viável, viável com ressalvas, inviável, bloqueado ou ainda não comprovado.

**Seções do documento**, nesta ordem:

| Seção | Conteúdo | Obrigatória |
| :--- | :--- | :--- |
| Capa | "Spike", título, issue, data, autor, horas previstas e gastas | Sim |
| Resumo da conclusão | Descrito acima | Sim |
| 1. Contextualização | A dúvida que originou o Spike e a proposta avaliada | Sim |
| 2. O que foi feito | Passos executados, ambiente e alterações feitas para testar (código, parâmetro) | Sim |
| 3. Evidências e testes | Os passos marcados da sessão | Não |
| 4. Respostas e achados | Uma resposta por dúvida da issue, quando houver, e os demais achados | Sim |
| 5. Riscos | Risco, efeito e o que reduz | Não |
| 6. Próximos passos | O que conclui o Spike e o que deve virar issue | Sim |
| 7. Limitações | O que não foi testado e por quê | Sim |
| Como repetir, tabela comparativa, glossário | Texto livre | Não |
| Anexos | Arquivos citados (auditorias, payloads) | Não |

**Achado.** Cada um tem: o que encontramos, impacto para o negócio, recomendação, quem decide e o **grau de prova**:
comprovado (API e banco), só na API, leitura de código, teste anterior ou não verificado. Achado comprovado exige ao
menos uma evidência ligada.

**Gerar.** **Gerar documento** oferece HTML e PDF, salvos na pasta da sessão.

**Aparência.** O documento segue o modelo de Spike do time: capa com "Spike", título e data, cabeçalho "SPIKE + título"
e rodapé com número em toda página, mesmas fontes e cores. O logo da empresa e o texto de rodapé não ficam no código
do Hub: em **Configurações > Qualidade**, cada pessoa informa a imagem do logo e o texto do rodapé, que ficam na máquina
dela. Sem isso, o documento sai sem logo e com o rodapé "Gerado pelo Hub Manager".

**Quebra de página.** Evidência que cabe numa página não é cortada. Evidência longa começa em página nova, e a
requisição e a resposta ficam inteiras sempre que cada uma couber.

**Publicar.** **Publicar no Jira** mostra a prévia e pede confirmação. O PDF e os anexos vão como arquivos. O comentário
varia de caso para caso, então o dev escolhe na prévia: resumo da conclusão inteiro, só o veredito com a frase, ou
nenhum comentário. O texto proposto pode ser editado antes de enviar. Os anexos são arquivos que a pessoa coloca na pasta da
sessão e marca na tela. Publicar de novo avisa que já houve uma publicação.

**Quando dá errado:**

- seção obrigatória vazia ou dúvida cadastrada sem situação: o botão de publicar avisa quais faltam e não publica. Gerar o
  documento continua permitido, com a marca "Rascunho" na capa;
- Jira fora do ar ou sem permissão: a mensagem diz o que aconteceu e como resolver, e nada se perde do documento;
- passo de evidência apagado depois de ligado a um achado: o documento abre, mantém o texto e avisa que a evidência não
  existe mais; achado comprovado que ficou sem evidência volta a barrar a publicação. Apagar a sessão apaga o documento
  junto, e a confirmação diz isso.

**Pelo assistente.** O roteiro `documento_spike` (prompt MCP e opção do `workflow_get_guide`) orienta a ler a issue,
propor as dúvidas quando houver, reunir o que foi executado e gravar o rascunho. As tools novas criam e atualizam o documento e
geram a prévia em HTML. O processo MCP não gera PDF, então o PDF e a publicação no Jira ficam na tela, com a pessoa.

## Critérios de aceite

- [ ] Dado uma issue com pontos de validação, quando crio o Spike, então título, descrição e horas vêm do Jira.
- [ ] Dado um Spike com seção obrigatória vazia, quando clico em publicar, então vejo a lista do que falta e nada é enviado.
- [ ] Dado um achado marcado como comprovado sem evidência ligada, quando salvo, então sou avisado.
- [ ] Dado um Spike preenchido, quando gero o PDF, então o resumo da conclusão está na página seguinte à capa, antes do sumário.
- [ ] Dado um Spike com dúvidas cadastradas, quando gero o PDF, então cada uma aparece no resumo com a situação e a seção da resposta.
- [ ] Dado um Spike sem dúvidas cadastradas, quando gero o PDF, então o resumo sai sem esse bloco e a publicação não é barrada por isso.
- [ ] Dado um achado com evidências ligadas, quando gero o PDF, então ele cita as evidências pelo número da seção 3.
- [ ] Dado a prévia da publicação, quando escolho "só o veredito" ou "sem comentário", então o Jira recebe exatamente isso, e o PDF vai anexado nos três casos.
- [ ] Dado uma sessão `dev` ou `qa` existente, quando a abro depois desta entrega, então ela se comporta como antes.
- [ ] Dado um caso real, quando o registro no Hub, então o documento gerado contém o mesmo conteúdo da resposta
      escrita à mão para ele (conferido pelo autor, que tem o material).
- [ ] Dado a tela em 1660x930, 1024x768 e tema escuro, quando a abro, então nada fica cortado nem em coluna estreita.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Contratos (`config.json`, REST, tools MCP, JSON de uso) | Arquivo novo `spike.json` na pasta da sessão. Tools MCP novas para ler, criar e atualizar o documento, e roteiro `documento_spike`. Ação de uso nova para geração e publicação |
| Modo Web/Docker e MCP (disponível, só leitura, não se aplica) | Edição disponível nos dois. PDF segue a mesma disponibilidade do relatório de evidência |
| Segurança (comando, caminho, URL, credencial) | Anexos passam pela mesma validação de nome de arquivo da evidência. Texto do documento é escapado no HTML |
| Sistemas externos em que grava | Jira: anexo e comentário, pelo serviço que a evidência já usa, com confirmação |
| Métrica de uso e Central de Ajuda | Tempo economizado por documento gerado. FAQ e bullet no card de Evidências do Guia dos Módulos |

## Entregas

1. Tipos, seções como dado, gravação e leitura do `spike.json`, com testes. Sem tela.
2. Relatório HTML e PDF do Spike, com testes do layout sobre um exemplo sem dados de pessoas nem de cliente.
3. Tela: aba **Spikes**, criação pela issue, resumo, seções e ligação com as evidências.
4. Publicação no Jira com o comentário do Spike.
5. Tools MCP, roteiro `documento_spike`, skill, ajuda e métrica.

## Validação

- **Automático:** validação do documento (obrigatórias, grau de prova, dúvidas opcionais), montagem do HTML, texto do comentário
  do Jira e o roteiro do MCP.
- **Só no sistema real:** busca da issue e publicação no Jira real, e a geração do PDF com prints grandes. O autor
  tem esse ambiente.
- **Caso de teste:** um caso real, do início ao fim, comparado com a resposta escrita à mão.

## Perguntas em aberto

Nenhuma. Respondidas pelo autor em 2026-12-23: o PDF basta; o comentário do Jira é escolhido a cada publicação; as
dúvidas da issue são um campo opcional preenchido à mão; e cada pessoa guarda seus documentos na própria máquina.
