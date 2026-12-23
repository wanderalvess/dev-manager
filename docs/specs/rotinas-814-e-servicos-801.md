# Rotinas, objetos de banco e serviços do WTA atualizados na mesma tela

- **Issue:** a criar (o arquivo ganha o número dela no nome)
- **Estado:** Entregue; falta validar num WTA real
- **Autor:** a definir
- **Módulos:** Catálogo de Rotinas; Karaf & OSGi e Ambiente WinThor (só o ponto de entrada)
- **Decisões relacionadas:** [0006](../decisions/0006-ambiente-winthor-local-no-windows.md), [0008](../decisions/0008-rotinas-pelo-azure-devops.md)

## Problema

Para deixar um ambiente em dia, a pessoa atualiza três coisas: as rotinas (arquivos), os objetos de banco (rotina 814) e
os serviços do Karaf (rotina 801). No Hub, as duas primeiras ficam em Rotinas, em janelas separadas, e a terceira fica em
Karaf & OSGi e em Deploy, onde quem atualiza rotinas não procura.

O catálogo da 801 também é difícil de usar. Num WTA local, em 2026-12-23:

- "Instalações" trouxe 4117 linhas para 79 serviços, porque cada versão é uma linha. "Selecionar todos" marca as 4117.
- Nessa lista, `versaoAnterior` veio igual à própria versão em todas as linhas. A tela a mostra como a versão atual.
- "Atualizações" trouxe 15 versões de um só serviço (`winthor-core-servico`, instalada 1.39.0.1), todas em homologação.
- Serviço instalado e em dia não aparece em nenhuma das duas listas.
- Nenhuma das 4132 linhas trouxe dependências. A tela mostra "0 declaradas" e diz que o Karaf resolve, o que esconde o risco.

As dependências existem. Nos 170 `features.xml` do WinThor já baixados nesse WTA, 41 declaram outro serviço `winthor-*`, alguns
com faixa rígida (`winthor-fornecedor 0.38.0.0` exige `winthor-core-data [1.8,2)`). Os outros 129 não declaram nenhum, mas isso
não prova que não precisem: a exigência entre pacotes fica no MANIFEST dos jars, fora do XML.

## Escopo

**Entra:**

- Rotinas passa a ter três áreas: **Rotinas**, **Objetos de banco (814)** e **Serviços (801)**.
- As três usam o mesmo desenho: lista à esquerda, detalhe à direita e ação em lote embaixo.
- Em Serviços, uma linha por serviço, com a versão instalada e a de destino. As outras versões ficam no detalhe.
- Antes de instalar um serviço ou uma rotina da 801, o Hub mostra as dependências e o que muda junto.
- As abas da janela da CCW que tratam de uma rotina (CCW, Azure, Arquivo, Histórico) vão para o detalhe dela.

**Não entra:**

- Outro caminho de instalação: o serviço, os canais IPC, as rotas REST e as tools MCP que instalam pela 801
  continuam os mesmos.
- Desinstalar serviço (continua em Karaf & OSGi, Features).
- Dizer se há versão nova de cada rotina na CCW ou no Azure (já estava fora na decisão 0008).

## Como vai funcionar

**Navegação.** Três abas grandes no topo dizem onde cada área grava (pasta das rotinas, banco do WTA, Karaf do WTA) e o que
está pendente. O endereço do WTA fica sempre visível. A tela lembra a última área usada. Atalhos e Build Delphi viram botões
do cabeçalho.

**Rotinas.** Lista com favoritas no topo, módulo, versão instalada e **Abrir**. O detalhe atualiza por CCW, Azure ou Arquivo,
mostra o Histórico e confere o que a rotina exige do banco. **Atualizar em lote** e a Árvore CCW continuam em janela.

**Objetos de banco (814).** O conteúdo da janela atual, na página: colar os nomes do aviso, filtrar pendentes, marcar e
atualizar. A conferência antes de abrir uma rotina não muda.

**Serviços (801).** Três listas:

| Lista | Fonte | Mostra |
| :--- | :--- | :--- |
| Para atualizar | `/atualizacao` | instalada → destino |
| Em dia | `feature:list -i` do Karaf, menos os que têm atualização | versão instalada |
| Disponíveis | `/instalacao`, agrupado por nome | "não instalado" → destino |

- "Em dia" depende do console do Karaf. Sem ele, a lista diz que não deu para ler e o que fazer; as outras funcionam.
- O destino sugerido é a versão **liberada** mais nova, nunca menor que a instalada. Sem liberada, é a mais nova em
  homologação, com aviso na lista, no detalhe e na confirmação.
- A instalação é **pela API do WTA** por padrão: usa o mesmo endereço do catálogo, local ou container.
  **Console Karaf** continua como opção, para acompanhar o log ou só registrar o repositório.
- Antes de instalar, o Hub confirma o endereço do WTA, os serviços e as versões. A janela antiga instalava sem perguntar.
- Depois, o Hub relê o catálogo. Se a versão não mudou, o serviço continua pendente, com o motivo e o que fazer. A API
  responde 200 mesmo sem mudar a versão, e a janela antiga dava como concluído.

**Dependências (801).** Valem para serviços e para rotinas web, que costumam depender de um serviço. Ao escolher a versão, o
Hub lê o `features.xml` dela e compara com o que está instalado:

| Situação | O que a tela faz |
| :--- | :--- |
| Instalada e dentro da faixa | Mostra "já atende" |
| Falta ou está abaixo, e o catálogo tem uma versão que serve | Entra no plano como "vai junto", com a versão |
| Falta ou está fora da faixa, e nenhuma versão serve | Bloqueia, com quem exige, a faixa e a versão atual |
| Outro serviço instalado deixa de ser atendido pela versão nova | Bloqueia e lista os afetados |
| Dois itens do lote pedem versões opostas | Bloqueia o lote e aponta os dois |
| Não deu para ler o XML ou a lista de instalados | Diz "não conferida" e pede confirmação própria |

- Sem dependência no XML, o texto é "nenhuma declarada", nunca "não tem dependências".
- A confirmação lista o plano inteiro, com as que vão junto e na ordem: dependências primeiro.
- O Hub não rebaixa versão nem troca liberada por homologação só para atender uma dependência.
- Depois, além da versão, confere se os bundles ficaram ativos e se há conflito de pacote, quando há console do Karaf. Falha
  aparece com o serviço que falta e o que fazer. O Hub não promete desfazer.
- Reaproveita `satisfiesSpec`, `parseFeaturesXml` e a leitura de conflitos do Karaf (`karafWiring`). No container, também o
  download do XML. No WTA do Windows falta ler os XML do disco e baixar os das versões novas.

**Outras entradas.** Karaf & OSGi e Deploy levam para Rotinas, Serviços. O Assistente do ambiente continua abrindo a janela
presa ao WTA dele, montada com os mesmos componentes.

## Critérios de aceite

- [ ] Dado o catálogo com várias versões por serviço, quando abro Disponíveis, então vejo uma linha por serviço.
- [ ] Dado um serviço sem versão liberada, quando peço para instalar, então a confirmação diz que é homologação.
- [ ] Dado que a versão instalada não mudou depois do pedido, então o serviço não aparece como atualizado.
- [ ] Dada uma dependência que falta e existe no catálogo, então ela aparece no plano com a versão antes de confirmar.
- [ ] Dada uma dependência fora da faixa e sem versão que sirva, então o Hub não instala e mostra quem exige o quê.
- [ ] Dado que a versão nova quebra a faixa de outro serviço instalado, então ele é listado antes de instalar.
- [ ] Dado que o `features.xml` não pôde ser lido, então a tela diz "não conferida", e não que está tudo certo.
- [ ] Dado o Karaf sem console, então Para atualizar e Disponíveis funcionam, e Em dia explica por que está vazia.
- [ ] Dado o WTA fora do ar, então Rotinas continua listando e abrindo, e as outras áreas mostram como resolver.
- [ ] Baixar pela CCW, pelo Azure, por arquivo, em lote e restaurar backup funcionam como antes.
- [ ] A tela ocupa a largura toda em 1660x930 e cabe em 1024x768, no claro e no escuro.

## Impacto

| Área | O que muda |
| :--- | :--- |
| Contratos (`config.json`, REST, tools MCP, JSON de uso) | Consulta nova, só leitura, para o plano de dependências (IPC e REST); o resto não muda |
| Segurança | O Hub lê o acesso ao Nexus já configurado no Karaf; a credencial não vai para tela, registro nem `config.json` |
| Modo Web/Docker | Mesmas áreas, pelas rotas que já existem |
| Sistemas externos em que grava | Os mesmos (WTA e Karaf), agora com confirmação e releitura |
| Central de Ajuda | Card de Rotinas, FAQ da 801, tour da página e manual |

## Entregas

1. Serviços agrupados por nome, com sugestão de versão, confirmação e releitura (lógica pura com testes).
2. Dependências: leitura dos XML (container e Windows), plano, bloqueios e conferência depois.
3. As três áreas na página, com Serviços e 814 dentro dela.
4. Rotinas em lista com detalhe, Ajuda, tour e novas entradas em Karaf & OSGi e Deploy.

## Validação

Testes cobrem o agrupamento, a escolha da versão, o plano de dependências, a releitura e os erros. A leitura do catálogo foi conferida num WTA local
real. **Nunca foi validado num WTA real:** instalar pela API com usuário (e o que o
`instala-com-dependencias` de fato instala junto) e atualizar objetos da 814. Isso só será feito com
autorização, num ambiente de teste.

## Decisões do pedido

Respondidas em 2026-12-23, com a aprovação da proposta:

- A API do WTA pode ser o padrão no lugar do Console Karaf? Sim.
- No WTA do Windows, o Hub pode baixar o `features.xml` usando os repositórios e o acesso já configurados no Karaf
  (`etc/org.ops4j.pax.url.mvn.cfg`)? Sim, só leitura e sem mostrar nem gravar a credencial.
- As rotinas podem passar de cartões para lista com detalhe ao lado? Sim.
