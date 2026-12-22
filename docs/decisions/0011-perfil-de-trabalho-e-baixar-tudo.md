# 0011 — Perfil de trabalho (QA, rotina, serviço) e "baixar tudo"

- **Data:** 2026-12-20
- **Estado:** direção definida em 2026-12-22 (ver "Respostas do usuário"). **Implementado:** sugestão pela
  issue na etapa Versão, com prévia e instalação em sequência (não validado com download real). **Falta:** lista
  conhecida com ajuste por pessoa, dependências de banco no mesmo plano e os perfis.

## Problema

Hoje a pessoa baixa a rotina (Catálogo/Azure), depois descobre à mão o que mais precisa para testá-la ou rodá-la:
outras rotinas, o serviço, objetos de banco. O pedido é escolher **para que** está trabalhando (QA, rotina, serviço)
e o Hub detectar as dependências e baixar tudo de uma vez.

## O que já existe (e o que não)

- **Dependências de banco por rotina:** `RoutineDependenciesService` + o mapa fixo `ROUTINE_DEPENDENCIES`
  (`src/shared/routineDependencies.ts`, ex.: 814 → LOGISTICA e PERMISSAO_ACESSO.930) consultam e atualizam as
  migrations pendentes no WTA. Cobre **banco**, só para rotinas listadas no mapa.
- **Instalação:** Azure (`AzureRoutineService`, lote via `BatchRoutineDownloadRequest`) e CCW já baixam várias
  rotinas em sequência, com backup e rollback.
- **Não existe:** nenhuma fonte que diga "a rotina X precisa das rotinas Y e Z" ou "este serviço precisa da versão
  N do WTA". Não há perfil salvo.

## Decisão proposta

1. **Perfil = receita nomeada**, não um modo da aplicação. Um perfil (`qa`, `rotina`, `servico`) é uma lista de
   passos que o Hub já sabe fazer, executada em ordem, com o resultado de cada passo na tela:
   instalar rotina(s) → atualizar dependências de banco → conferir versão do WTA/WSH → (QA) abrir a cobertura.
   Nada de lógica nova de instalação: o perfil só **orquestra** serviços existentes.
2. **Dependência entre rotinas precisa de fonte declarada.** Detectar adivinhando (ler o executável, o log) não é
   confiável. Primeira versão: um mapa versionado em `src/shared` (como o de banco), editável em Configurações pelo
   usuário para o que o time descobrir, com teste que protege o formato. A tela mostra "lista conhecida", nunca
   "completa".
3. **"Baixar tudo" é um plano, não um clique cego.** Antes de baixar, o Hub mostra o que vai fazer (rotina, versão,
   destino, o que será sobrescrito) e só executa com confirmação. Falha num item não desfaz os já instalados (cada
   um tem backup); o resumo diz o que ficou de fora. Reaproveita o lote e o rollback atuais.
4. **Perfil por usuário**, guardado no `config.json` (`workProfiles`), sem segredo. Um perfil padrão por papel,
   usando o papel que o onboarding já pergunta (dev, QA, ambos).
5. **Transportes:** serviço único em `src/main`, exposto por IPC e REST como as demais funções. **MCP: só leitura do
   plano** ("o que este perfil instalaria"); executar o plano fica fora do MCP, como a instalação já é hoje.
6. **Testes:** a montagem do plano é lógica pura em `src/shared` (entrada: perfil + mapas + versões disponíveis;
   saída: lista de passos), com teste unitário. A execução usa os serviços existentes com dependências injetadas.

## Alternativas descartadas

- **Descobrir dependências lendo binários/logs:** frágil e difícil de testar; erra em silêncio.
- **Perfil como modo global que muda o app inteiro:** o papel do onboarding já só reordena o menu; misturar os dois
  complica sem ganho.
- **Baixar sem prévia:** sobrescreve instalação de trabalho do usuário; contraria o resto do Hub (backup, confirmação).

## Respostas do usuário (2026-12-22)

- **O que baixar junto: o Hub sugere, a pessoa escolhe.** Quando a issue citar algo além da rotina testada, o Hub
  avisa. Nada é baixado sem marcação.
- **Perfil e lista: padrão no Hub, com ajuste de cada pessoa** nas Configurações (confirma os itens 2 e 4).

Como isso muda a proposta:

- A sugestão tem duas fontes, e a tela diz de onde veio cada item: **a issue** (outra rotina citada na issue, nas
  subtarefas ou nas vinculadas; o Hub já as separa em `otherVersions`, ver `src/shared/jiraIssueVersionScope.ts`) e
  **a lista conhecida** (mapa padrão mais o ajuste da pessoa).
- Citação não é prova de dependência: item vindo só da issue aparece **desmarcado**, com a chave da issue de origem.
  Item da lista conhecida pode vir marcado.
- Primeira entrega: na etapa Versão de "Testar pela issue", um aviso como "A issue também cita a rotina 2075 (40.0.3.35)"
  com a opção de incluir no plano. Dependências de banco entram pelo mapa que já existe.

## Perguntas em aberto (não impedem a primeira entrega)

- Existe uma lista pronta de rotinas que andam juntas (planilha, wiki, o utilitário `downloadRotinas`)? Sem ela, o
  mapa padrão começa vazio e a sugestão vem só da issue.
- O que o perfil **serviço** instala exatamente? (hoje o Hub troca versão de WTA/WSH em outro fluxo.)
- No **QA**, "baixar tudo" inclui os `.PC` e a versão de cada ambiente, ou só rotina e banco?

## Consequências

- Sem a fonte de dependências entre rotinas, a primeira entrega cobre banco e instalação em lote; o valor novo é a
  receita e a prévia, não a descoberta automática.
- O mapa de dependências passa a ser dado do time: precisa de dono para mantê-lo atualizado.
