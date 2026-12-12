estava vendo para continuar sobre a conexão com a lynn para ser nossa ia, eu peguei algumas informações, o que preciso perguntar?
LYNN Documents Agent03:31
Olá, bem-vindo! Estou aqui para te ajudar com os conceitos e conhecimentos sobre a Lynn, a plataforma de IA B2B da TOTVS.
A Lynn usa tecnologias generativas para criar respostas e pode apresentar informações erradas. Por isso, é bom checar as respostas.
V
Você03:32
tenho uma chave da lyyn, queria usar para aprimorar um produto com chat para repsonder sobre os nosso produtos. ocmo faço a integração?
LYNN Documents Agent03:34
Visão geral da integração
Para usar sua chave LYNN em um produto com chat que responde sobre seus produtos, o caminho é:
Criar/editar o agente no LYNN Builder com uma Tool de Knowledge Base para consultar a documentação dos seus produtos.
Carregar os produtos em uma Base de Conhecimento (PDFs, manuais etc.).
Publicar o agente para obter um AGENT_ID disponível na Gestão de Agentes.
Embutir o chat no seu produto usando o LYNN Widget (webcomponent), autenticando com sua chave via header x-dta-api-key.
1.
Monte o Flow do agente
Crie uma Base de Conhecimento com os materiais dos seus produtos (menu Base de Conhecimento no LYNN Builder — upload de PDFs é processado e vetorizado automaticamente). Depois, configure um llm_chat com uma tool knowledge_base apontando para o artifact_id dessa base:
{
  "schema": "0.0.1-alpha",
  "info": { "name": "agente-produtos", "description": "Agente para responder sobre produtos" },
  "flow": {
    "nodes": [
      { "type": "start", "name": "inicio", "args": {}, "next": "responder" },
      {
        "type": "llm_chat",
        "name": "responder",
        "args": {
          "system_prompt": "Você é um assistente especializado nos produtos da empresa. Use a tool buscar_produto para consultar a base de conhecimento antes de responder.",
          "tools": ["buscar_produto"],
          "model": "gpt-4o-mini"
        },
        "next": "fim"
      },
      { "type": "end", "name": "fim", "args": {} }
    ]
  },
  "tools": [
    {
      "name": "buscar_produto",
      "description": "Busca informações sobre produtos na base de conhecimento",
      "type": "knowledge_base",
      "args": {
        "content": "{{ context.tool.pergunta }}",
        "artifact_id": "SEU_ARTIFACT_ID",
        "top_k": 5
      },
      "params": {
        "type": "object",
        "properties": {
          "pergunta": { "type": "string", "description": "Pergunta sobre o produto" }
        },
        "required": ["pergunta"],
        "additionalProperties": false
      }
    }
  ]
}
Substitua SEU_ARTIFACT_ID pelo ID da sua Base de Conhecimento.
2.
Publique o agente
A publicação é o que torna o agente disponível para instalação/consumo. A habilitação acontece sobre uma versão do agente (não sobre o rascunho) e exige que o agente passe nos critérios de publicação automáticos do LYNN.
3.
Embuta o chat com o LYNN Widget
O LYNN Widget é um webcomponent (<dta-chat> + <dta-chat-anchor>) para incorporar a interface de chat no seu produto. Carregue via CDN:
<script defer src="https://assets.dta.totvs.ai/client/stable/dta_chat.js"></script>
<dta-chat-anchor></dta-chat-anchor>
<dta-chat></dta-chat>
Configure o endpoint do seu agente e os headers de autenticação (incluindo sua chave) pelo evento dta-chat-ready:
window.addEventListener(
    'dta-chat-ready',
    (event) => {
        const dtaChatApi = event.detail;
        dtaChatApi.config(getConfig());        dtaChatApi.addHeaders({            ['x-dta-project']: 'nome-do-projeto',            ['x-dta-api-key']: 'SUA_API_KEY',        });    },    { once: true },
);
function getConfig() {
    const baseUrl = https://totvs.dta.totvs.ai/api/agents/projects/TENANT/agents/AGENT_ID/run;
    return {        apiInit: {            url: baseUrl + '/run',            sendHeaders: ['x-dta-project', 'x-dta-api-key'],        },        apiMessage: {            url: baseUrl + '/run',            method: 'POST',            sendHeaders: ['x-dta-project', 'x-dta-api-key'],        },        header_session_prefix: null,        header_thread_prefix: null,        header_session: 'x-dta-session-id',        header_thread: 'x-dta-trace-id',    };
}
Substitua TENANT e AGENT_ID pelos valores do seu agente publicado.
Importante sobre a chave: o header x-dta-api-key é a credencial do Proxy que autentica a aplicação consumindo os serviços LYNN. Trate-a como segredo — nunca a exponha em código client-side público sem proteção adicional (considere um backend proxy que injete a chave, evitando expô-la no front-end do seu produto).
Referências
Bases de Conhecimento
Knowledge Base Tool - Search
LLM Node
Publicação de Agentes
LYNN Widget
Chaves de Acesso
Se precisar de um nível de controle mais fino sobre o chat (histórico, sessões, autenticação de usuários finais), consulte também a documentação de Interface Conversacional. Caso seu caso de uso envolva algo não coberto aqui (ex.: SSO específico do widget), me avise que busco pontos adicionais.
V
Você04:10
e seu absorver essa complexidade e só precisar do motor?
LYNN Documents Agent04:10
Sim — dá para usar só o "motor" do LYNN, sem a camada de interface (Widget), consumindo diretamente a API do agente. Nesse modelo, você constrói a própria tela de chat no seu produto e apenas chama o endpoint REST do agente publicado, usando sua chave.
Como funciona
Um agente com Acesso Direto expõe um endpoint REST dedicado. Você envia a mensagem do usuário, recebe a resposta do LLM e trata a exibição como quiser na sua UI.
Endpoint
POST https://totvs.studio.lynn.totvs.ai/api/agents/projects/{project_id}/agents/{agent_id}/run
Headers
x-dta-api-key: SUA_API_KEY
x-dta-project: nome-do-projeto
Content-Type: application/json
Opcionais, para manter contexto de conversa e rastreabilidade:
x-dta-session-id: id-da-sessao
x-dta-trace-id: id-de-rastreamento
Body
{
  "content": "Qual a diferença entre o plano A e o plano B?",
  "data": {},
  "dta_extras": {}
}
Exemplo com cURL
curl -X POST 'https://totvs.studio.lynn.totvs.ai/api/agents/projects/meu-projeto/agents/123456/run' 

  -H 'x-dta-api-key: <SECRET>' 

  -H 'x-dta-project: meu-projeto' 

  -H 'Content-Type: application/json' 

  --data-raw '{
    "content": "Qual a diferença entre o plano A e o plano B?",
    "data": {},
    "dta_extras": {}
  }'
Resposta
{
  "data": {
    "llm_response": {},
    "messages": [],
    "session": {},
    "trace_id": "c13990a3-acf7-4ce5-9dfb-1dcf2a7b229a",
    "session_id": "4742f6d2-b120-46bc-b54d-7ff1ac96246b",
    "version": 0
  },
  "content": "Resposta do agente",
  "dta_extras": {}
}
Use content da resposta para exibir a mensagem, e reenvie o session_id recebido nas próximas chamadas (via x-dta-session-id) para manter o histórico da conversa.
O que você ainda precisa fazer
Montar o Flow do agente com a Tool de Knowledge Base apontando para os produtos (igual ao exemplo anterior).
Publicar o agente e habilitá-lo com Acesso Direto, para que o endpoint REST fique exposto.
Proteger a chave x-dta-api-key: como você só precisa do motor (API), o ideal é a chamada partir do seu backend, nunca do client-side, evitando expor a credencial.
Resumindo as duas abordagens
Abordagem	O que você ganha	O que você constrói
LYNN Widget	UI de chat pronta (<dta-chat>)	Só integra o script e o endpoint
API direta	Controle total da UI/UX do chat	Toda a interface de chat no seu produto
Referências
API
Agentes com Acesso Direto
Habilitar para Gestão de Agentes
Chaves de Acesso
Eu pediria à Lynn detalhes oficiais da API para integração server-side, não mais orientações sobre o Widget. Você pode enviar:
Quero integrar a Lynn ao backend do Hub Manager e usar somente o agente como motor de respostas, sem o Widget. Preciso que você confirme, com documentação oficial:
1.
Qual é o endpoint exato de execução e um exemplo válido de requisição/resposta? O exemplo recebido parece acrescentar /run duas vezes.
2.
Na URL, project_id é o mesmo valor enviado em x-dta-project ou são identificadores diferentes?
3.
Como manter uma conversa entre chamadas: qual header/campo devo reenviar e como criar/encerrar uma sessão? Há suporte a streaming?
4.
Quais são os formatos de erro, limites de requisições, timeouts e códigos HTTP?
5.
Como habilitar Acesso Direto e verificar que o agente está publicado e autorizado para API?
6.
A chave pode ser usada pelo backend do nosso produto para atender vários usuários finais? Há restrições de compartilhamento, cobrança, quotas ou isolamento de sessões?
7.
Que controles existem para proteger dados enviados ao agente, e quais são as regras de retenção e uso desses dados?
8.
Para responder sobre nossos produtos, como configurar e atualizar a Knowledge Base, e como identificar quando a resposta não foi fundamentada nela?
O ponto mais importante é confirmar endpoint, identificadores do projeto e uso da chave para múltiplos usuários. A chave deve ficar somente no backend, nunca no frontend nem em mensagens ou repositórios.
Fork Chat
•
Copilot Fusion Standard • 0.9 Credits
só para alinhar melhor.
nós já temos a base de dados, precisamos só processar, corto?
Entendi: vocês já têm a base de dados dos produtos; querem usar a Lynn para processar essas informações e responder no chat. Não precisam começar criando uma base do zero — mas é importante confirmar como a Lynn acessa a base existente: consulta direta, API/conector ou ingestão e indexação dos dados.
Você pode perguntar:
Já temos uma base de dados com as informações dos nossos produtos. Queremos usar a Lynn somente como motor para processar essas informações e responder às perguntas dos usuários, com uma interface de chat própria.  
A Lynn consegue consultar nossa base diretamente ou precisamos disponibilizar os dados por API ou enviá-los para uma Knowledge Base da Lynn? Se precisar de ingestão, como atualizar os dados quando os produtos mudarem?  
Também preciso saber quais formatos e campos são aceitos, como configurar a busca para responder apenas com informações encontradas, e quais controles existem para proteger os dados. Por fim, confirme o endpoint e o fluxo de autenticação para chamar o agente pelo nosso backend.
Assim vocês evitam presumir que “já temos banco” significa que a Lynn consegue consultá-lo diretamente.
Fork Chat
•
Copilot Fusion Standard • 1.2 Credits
Proxy
O Proxy é um gateway unificado para modelos de inteligência artificial desenvolvido pela TOTVS. Ele fornece uma API padronizada para acessar diferentes provedores de IA através de uma única interface.
Objetivo
Centralizar e padronizar o acesso a diferentes modelos de IA
Gerenciar autenticação e autorização para múltiplos provedores
Monitorar e observar o uso dos modelos através de métricas e logs
Implementar cache para otimizar performance e reduzir custos
Fornecer alta disponibilidade com failover entre diferentes chaves/organizações
Endpoints Disponíveis
Ambientes
Produção: https://proxy.lynn.totvs.ai
O endereço anterior, https://proxy.dta.totvs.ai, continua funcionando.
Autenticação
Todas as requisições devem incluir o header de autorização:
Authorization: Bearer <PROXY_API_KEY>
APIs Disponíveis
1.
Chat Completions
Endpoint compatível com a API OpenAI para conversas com modelos de linguagem.
POST /chat/completions
Exemplo:
curl -X POST https://proxy.lynn.totvs.ai/chat/completions 

  -H "Authorization: Bearer YOUR_TOKEN" 

  -H "Content-Type: application/json" 

  -d '{
    "model": "gpt-4o",
    "messages": [
      {"role": "user", "content": "Olá! Como você pode me ajudar?"}
    ],
    "temperature": 0.7,
    "max_tokens": 1000
  }'
2.
Embeddings
Gera representações vetoriais de texto para busca semântica e análise.
POST /v1/embeddings
Exemplo:
curl -X POST https://proxy.lynn.totvs.ai/v1/embeddings 

  -H "Authorization: Bearer YOUR_TOKEN" 

  -H "Content-Type: application/json" 

  -d '{
    "model": "text-embedding-3-large",
    "input": "Texto para gerar embedding"
  }'
LYNN como motor, com chat e base próprios
Respondendo ponto a ponto:
1.
A LYNN consulta sua base diretamente ou precisa de ingestão/API?
A LYNN não consulta seu banco de dados diretamente. Não há suporte documentado a um node que faça SELECT/leitura direta de banco de dados externo. Existem dois caminhos oficiais, e a escolha depende de como você quer manter os dados sincronizados:
Opção	Como funciona	Quando usar
Expor seus dados via API própria	A LYNN chama sua API em tempo real a cada pergunta (Api Tool / Api client Node)	Dados mudam com frequência; você quer sempre a informação mais atual, sem replicar dados na LYNN
Ingestão na Knowledge Base	Você envia os documentos (PDF, texto etc.) para a Base de Conhecimento da LYNN, que vetoriza o conteúdo para busca semântica	Conteúdo mais "documental" (manuais, fichas técnicas); você aceita reprocessar quando os produtos mudarem
Como você já tem uma base de dados estruturada com as informações dos produtos, a via de API própria tende a ser a mais aderente: evita duplicar/sincronizar dados e garante que a resposta reflita o estado atual do seu catálogo.
Exemplo: Tool que consulta sua API de produtos
{
  "name": "consultar_produtos",
  "description": "Consulta a base própria de produtos via API interna",
  "type": "api",
  "args": {
    "url": "https://api.suaempresa.com/produtos?busca={{ context.tool.termo }}",
    "method": "GET",
    "headers": {
      "Authorization": "Bearer {{ context.secrets.PRODUTOS_API_TOKEN }}"
    }
  },
  "params": {
    "type": "object",
    "properties": {
      "termo": { "type": "string", "description": "Termo de busca do produto" }
    },
    "required": ["termo"],
    "additionalProperties": false
  }
}
O token de acesso à sua API fica em Secrets (context.secrets.PRODUTOS_API_TOKEN), nunca hardcoded no manifesto.
2.
Se precisar de ingestão (Knowledge Base), como atualizar quando os produtos mudarem?
Se optar por carregar os dados na Knowledge Base (ex.: fichas técnicas em PDF), a atualização funciona por versionamento: ao republicar a base, uma nova versão só é criada se desde a última publicação houve alteração de documentos (adição, remoção, substituição), mudança de configuração ou retreino. Se nada mudou, a publicação reaproveita a versão existente. Ou seja: não há sincronização automática contínua — é um processo que você precisa disparar (upload de novos documentos) sempre que o catálogo mudar. Não há endpoint de ingestão documentado para automatizar isso via API; o fluxo é via upload na interface do LYNN Builder.
Formatos aceitos na Knowledge Base
application/pdf — processado e extraído como markdown (com extract_markdown habilitado)
image/png — análise visual, se o modelo suportar
text/plain — processado diretamente
audio/mpeg — transcrito via Whisper, se habilitado
Esses tipos precisam estar declarados em dta_file_types no node start do manifesto para serem aceitos.
3.
Como configurar a busca para responder apenas com o que foi encontrado?
Isso depende da via escolhida:
Com API própria
Instrua no system_prompt do node llm_chat que o modelo só deve responder com base no retorno da tool, sem complementar com conhecimento próprio:
"system_prompt": "Você é um assistente de produtos. Use exclusivamente a tool consultar_produtos para obter informações. Se a tool não retornar dados relevantes, responda que não possui essa informação. Nunca invente dados sobre produtos."
Com Knowledge Base
Use o kb_search (busca bruta, retorna chunks) com similarity_cutoff para descartar resultados pouco relevantes, e condicione a resposta do LLM ao que foi retornado:
{
  "type": "kb_search",
  "name": "buscar_documentos",
  "args": {
    "artifact_id": "SEU_ARTIFACT_ID",
    "content": "{{ input.content }}",
    "top_k": 5,
    "similarity_cutoff": 0.7,
    "only_chunks": false
  },
  "next": "responder"
}
similarity_cutoff (0.0 a 1.0): resultados abaixo do limiar são excluídos — use valores mais altos (ex.: 0.7+) para reduzir ruído.
No node seguinte (llm_chat), referencie o resultado (context.steps[-1].output) e instrua a responder só com base nisso.
Alternativa: o kb_completion já faz o processamento duplo (busca + geração de resposta) em uma única chamada, com temperature baixa (padrão 0.0) para reduzir criatividade/alucinação — mais simples, porém com custo e latência maiores que o kb_search.
4.
Controles para proteger os dados
Secrets: credenciais (tokens de API, chaves) ficam isoladas por projeto, versionadas, acessadas via context.secrets.NOME — nunca expostas no manifesto ou nos logs.
Compartilhamento/Acessos do Agente: o agente é privado por padrão. Via Integração Externa, você gera uma chave de API dedicada por agente, com autenticação Authorization: Bearer <SERVICE_KEY>. É possível também restringir o agente a grupos de usuários específicos (modo restrito) na janela Acessos do Agente.
Proxy (Governance): atua como gateway entre o agente e os modelos de IA, protegendo as credenciais dos provedores (o agente nunca tem acesso direto à chave do provedor de LLM) e aplicando limites de gasto, cache e auditoria por chave/projeto.
Monitor (Governance): permite auditar traces e custos das execuções, útil para rastrear o uso dos dados dos produtos.
Como o motor de IA não tem acesso direto ao seu banco, o controle mais crítico fica do seu lado: a API de produtos que você expõe para a Api Tool deve ter sua própria autenticação (o token fica em Secrets) e, se necessário, filtrar o que pode ser exposto ao agente.
5.
Endpoint e autenticação para chamar o agente pelo backend
Confirmado: o fluxo é via chamada direta ao endpoint do agente publicado com Acesso Direto, a partir do seu backend (nunca do client-side, para não expor a chave).
POST https://totvs.studio.lynn.totvs.ai/api/agents/projects/{project_id}/agents/{agent_id}/run
Headers obrigatórios:
x-dta-api-key: SUA_API_KEY
x-dta-project: nome-do-projeto
Content-Type: application/json
A x-dta-api-key é obtida na chave de compartilhamento do agente no LYNN Builder — cada agente tem sua própria chave para execução via API.
Body:
{
  "content": "Qual a diferença entre o plano A e o plano B?",
  "data": {},
  "dta_extras": {}
}
Para manter contexto de conversa, reenvie o session_id recebido na resposta via header x-dta-session-id nas chamadas seguintes.
Se o processamento for demorado (ex.: muitas chamadas de API em cadeia) ou você quiser desacoplar requisição e resposta, considere o modelo assíncrono via Jobs (POST .../jobs, polling por trace_id, timeout de 10 minutos).
Manifesto de referência (API própria + resposta restrita)
{
  "schema": "0.0.1-alpha",
  "info": { "name": "agente-produtos-api", "description": "Agente que consulta API própria de produtos" },
  "flow": {
    "nodes": [
      { "type": "start", "name": "inicio", "args": {}, "next": "responder" },
      {
        "type": "llm_chat",
        "name": "responder",
        "args": {
          "system_prompt": "Você é um assistente de produtos. Use exclusivamente a tool consultar_produtos para obter informações. Se a tool não retornar dados relevantes, responda que não possui essa informação. Nunca invente dados sobre produtos.",
          "tools": ["consultar_produtos"],
          "model": "gpt-4o-mini"
        },
        "next": "fim"
      },
      { "type": "end", "name": "fim", "args": {} }
    ]
  },
  "tools": [
    {
      "name": "consultar_produtos",
      "description": "Consulta a base própria de produtos via API interna",
      "type": "api",
      "args": {
        "url": "https://api.suaempresa.com/produtos?busca={{ context.tool.termo }}",
        "method": "GET",
        "headers": {
          "Authorization": "Bearer {{ context.secrets.PRODUTOS_API_TOKEN }}"
        }
      },
      "params": {
        "type": "object",
        "properties": {
          "termo": { "type": "string", "description": "Termo de busca do produto" }
        },
        "required": ["termo"],
        "additionalProperties": false
      }
    }
  ]
}
Referências
Sistemas Integrados
Api client Node
Api Tool
Bases de Conhecimento
KB Search Node
Knowledge Base Tool - Completion
Secrets
Compartilhamento
Proxy - Conceito
Monitor
API
Jobs
Não há documentação publicada sobre conector nativo de banco de dados (SQL direto) — se esse for um requisito essencial, recomendo abrir uma issue pelo formulário oficial para validar com a equipe LYNN.
� Using Cascade: a solver will work on your request, followed by a review pass and fixes if needed.
Main · GPT-6.1 Sol | 14s
Review · GPT-6 Luna | 13s
Agora sim: o Proxy da Lynn é o que vocês procuram, se quiserem manter o chat, a base e a busca sob controle do Hub. Não é necessário criar agente no Builder nem replicar a base na Lynn.
O fluxo fica:
Chat do Hub → busca na nossa base → pergunta + trechos relevantes → Proxy Lynn → resposta no chat.
Nesse modelo, o Hub busca os dados; a Lynn apenas processa o contexto enviado e gera a resposta. O endpoint informado é POST https://proxy.lynn.totvs.ai/chat/completions, com Authorization: Bearer <PROXY_API_KEY> — diferente da API de agentes.
Para fechar o contrato da integração, pergunte:
Vamos usar somente o Proxy Chat Completions, com chat, histórico e recuperação de contexto próprios. Nossa chave está habilitada para esse endpoint? Quais modelos podemos utilizar? Há suporte a stream: true no padrão SSE da OpenAI? Quais os limites de contexto, requisições e custos? Os prompts e documentos enviados ficam armazenados ou são usados para treinamento? Existe documentação OpenAPI com os formatos de resposta e erro?
Não precisamos do endpoint de embeddings se a busca atual já atende. E a chave deve ficar no processo backend, nunca no React.
Fork Chat
•
Copilot Fusion High • 19.1 Credits
Proxy Chat Completions — respostas por item
1.
Sua chave está habilitada para este endpoint?
O endpoint /chat/completions é liberado por chave, conforme os Modelos Disponíveis selecionados na configuração da própria chave em Chaves de Acesso: é possível dar acesso total a todos os modelos ou restringir a um subconjunto, mas é obrigatório ter pelo menos um modelo de Chat selecionado.
Não tenho visibilidade da configuração específica da sua chave — confirme na tela Chaves de Modelos > [sua chave] > Modelos Disponíveis se há ao menos um modelo do modo Chat habilitado.
2.
Quais modelos podem ser usados?
O Proxy expõe 54 modelos no modo Chat, dos provedores Azure OpenAI, Google Vertex AI e OpenAI (há também modos separados para Embedding, Audio, Imagem e TTS, não aplicáveis ao seu caso). A lista nominal completa de modelos (ex.: gpt-4o, gpt-4o-mini etc.) está na página Modelos Disponíveis — consulte-a para confirmar exatamente quais estão habilitados para sua chave, já que isso pode variar por plano/configuração.
3.
Há suporte a stream: true no padrão SSE da OpenAI?
Sim. O Proxy é compatível com a API OpenAI e suporta explicitamente os parâmetros stream e stream_options na chamada de Chat Completions. Como o endpoint segue a especificação da OpenAI, o comportamento esperado é o streaming via Server-Sent Events no mesmo formato. Recomendo validar o comportamento específico de encerramento/chunking no seu client antes de ir a produção, pois a documentação não detalha particularidades de implementação do SSE além da lista de parâmetros suportados.
Parâmetros OpenAI suportados pelo Proxy em Chat Completions: logprobs, top_logprobs, max_tokens, max_completion_tokens, n, seed, stream, stream_options, temperature, top_p, tools, tool_choice, function_call, functions, max_retries, extra_headers, parallel_tool_calls, service_tier, safety_identifier, prompt_cache_key, prompt_cache_retention, store, response_format, user, reasoning_effort, verbosity.
4.
Limites de contexto, de requisições e de custos
Contexto (janela de tokens) e rate limit (requisições/minuto): não há documentação pública com valores numéricos para esses limites. Eles tendem a seguir os limites nativos de cada modelo/provedor, mas isso não está explicitado na KB — se for um requisito de dimensionamento crítico, oriento abrir uma issue para validar com a equipe LYNN.
Custos: o controle é feito por limite de gasto (budget), configurável em três níveis — por chave de acesso, por projeto/agente, e um teto agregado por tenant (ajustável pelo Administrador na tela "Chaves de Modelos", botão "Editar limite da tenant"). Não há tabela de preços por modelo documentada na KB; o acompanhamento de tokens e custo por chamada é feito no Monitor.
5.
Prompts e documentos enviados ficam armazenados ou são usados para treinamento?
Não há documentação pública explícita sobre retenção de prompts para fins de treinamento de modelos. O que está documentado é que o Proxy atua como gateway de auditoria — registrando requisições para fins de segurança/observabilidade (visível no Monitor) e aplicando cache de respostas idempotentes para reduzir custo/latência (ou seja, respostas podem ser reaproveitadas internamente em chamadas equivalentes).
Como esse ponto tem implicação direta em compliance/LGPD, não vou especular além do que está documentado. Recomendo formalizar essa pergunta (retenção, uso para treinamento, política de cache) pelo formulário oficial de Abertura de Issues antes de enviar dados sensíveis de produção.
6.
Documentação OpenAPI com formatos de resposta/erro
Não encontrei uma especificação OpenAPI publicada especificamente para o Proxy na KB. O que existe documentado é:
A compatibilidade de request/response segue o padrão da API OpenAI para Chat Completions.
Erros da plataforma (quando aplicável) seguem o formato de 8 dígitos CC-D-S-EUI (Componente / Domínio / Severidade / Identificador único) descrito no Sistema de Tratamento de Erros — mas não localizei a tabela de códigos específica do componente Proxy.
Se precisar do schema OpenAPI formal para gerar client/SDK, registre a necessidade no formulário de Abertura de Issues.
Endpoint de referência
curl -X POST https://proxy.lynn.totvs.ai/chat/completions 

  -H "Authorization: Bearer <SUA_CHAVE>" 

  -H "Content-Type: application/json" 

  -d '{
    "model": "gpt-4o",
    "messages": [
      {"role": "user", "content": "Pergunta do usuário"}
    ],
    "temperature": 0.2,
    "stream": true
  }'
Como vocês mantêm histórico e recuperação de contexto próprios, basta montar o array messages (incluindo system prompt e histórico relevante) a cada chamada — o Proxy não mantém sessão de conversa, isso é responsabilidade do seu backend.
� Using Critique: a solver will draft a result, a critic will review it, and the original solver will revise it if needed.
Draft · Claude Opus 5.5 | 32s
Critique · GPT-6 Luna | 17s
Review · Claude Opus 5.5 | 43s
Searched
baseUrl|openai-compatible|chat/completions
Vou conferir se o LlmService do Hub já aceita uma URL compatível com OpenAI antes de afirmar isso.
Searched
chat/completions|baseUrl|openai-compatible|'openai'
Read
LlmService.ts
: 308-345
Com essas respostas, já dá para integrar o Hub à LYNN. Conferi o código: o cliente de IA do Hub já monta o endereço /chat/completions e manda a chave no cabeçalho Authorization. Ele não usa streaming, então a falta de detalhes sobre o streaming da LYNN não atrapalha agora.
O que a LYNN já confirmou: o endereço https://proxy.lynn.totvs.ai/chat/completions, a chave enviada como Bearer, o formato da OpenAI e o limite de gasto por chave, projeto e tenant. O Proxy não guarda a conversa: o próprio Hub reenvia o histórico a cada chamada.
O que ainda falta saber:
1.
Quais modelos estão liberados na sua chave. Confira na tela Chaves de Modelos.
2.
Os limites de tamanho de contexto e de requisições por minuto.
3.
Se as mensagens ficam guardadas, se servem para treinar modelos e como funciona o cache. Esse ponto barra o envio de SQL, logs ou dados de cliente até a LYNN responder pelo formulário de Abertura de Issues.
Teste no Hub: em Configurações → LLM, cadastre um provedor do tipo OpenAI, com a URL https://proxy.lynn.totvs.ai, a chave do Proxy e um modelo de chat liberado (por exemplo, gpt-4o-mini). Use só dados que não sejam sensíveis enquanto o item 3 estiver aberto.
Quer que eu faça esse teste de conexão?
Fork Chat
•
Copilot Fusion High • 117.3 Credits
Modelos
O Proxy oferece acesso a diversos modelos de IA de diferentes provedores. Abaixo está a lista completa de modelos disponíveis, organizados por modo de operação.
Estatísticas Gerais
Total de Modelos: 73
Modelos por Modo
Audio Speech: 2 modelos
Audio Transcription: 4 modelos
Chat: 54 modelos
Embedding: 8 modelos
Geração de Imagens: 4 modelos
Text to Speech: 1 modelo
Provedores
Azure OpenAI
Google Vertex AI
OpenAI
Tabela Resumo
tts-1	OpenAI	Audio Speech	N/A	N/A	$0.0000150000/char	-
tts-1-hd	OpenAI	Audio Speech	N/A	N/A	$0.0000300000/char	-
gpt-4o-mini-transcribe	OpenAI	Audio Transcription	16.000	2.000	$0.00000125	$0.000005
gpt-4o-transcribe	OpenAI	Audio Transcription	16.000	2.000	$0.0000025	$0.00001
whisper-1	OpenAI	Audio Transcription	N/A	N/A	$0.0001000000/seg	$0.0001000000/seg
whisper-azure	Azure OpenAI	Audio Transcription	N/A	N/A	$0.0001000000/seg	$0.0001000000/seg
claude-haiku-4-5	Google Vertex AI	Chat	200.000	64.000	$0.000001	$0.000005
claude-haiku-5-5	Google Vertex AI	Chat	1.000.000	128.000	$0.0000001	$0.0000005
claude-opus-4-5	Google Vertex AI	Chat	200.000	64.000	$0.000005	$0.000025
claude-opus-4-6	Google Vertex AI	Chat	1.000.000	128.000	$0.000005	$0.000025
claude-opus-4-7	Google Vertex AI	Chat	1.000.000	128.000	$0.000005	$0.000025
claude-opus-4-8	Google Vertex AI	Chat	1.000.000	128.000	$0.000005	$0.000025
claude-opus-5-5	Google Vertex AI	Chat	1.000.000	128.000	$0.000004	$0.00002
claude-sonnet-4-5	Google Vertex AI	Chat	200.000	64.000	$0.000003	$0.000015
claude-sonnet-4-6	Google Vertex AI	Chat	1.000.000	64.000	$0.000003	$0.000015
claude-sonnet-5	Google Vertex AI	Chat	1.000.000	128.000	$0.000002	$0.00001
claude-sonnet-5-5	Google Vertex AI	Chat	1.000.000	128.000	$0.000002	$0.00001
gemini-2.5-flash	Google Vertex AI	Chat	1.048.576	65.536	$0.0000003	$0.0000025
gemini-2.5-flash-lite	Google Vertex AI	Chat	1.048.576	65.536	$0.0000001	$0.0000004
gemini-2.5-pro	Google Vertex AI	Chat	1.048.576	65.536	$0.00000125	$0.00001
gemini-3-flash-preview	Google Vertex AI	Chat	1.048.576	65.536	$0.0000005	$0.000003
gemini-3.1-flash-lite	Google Vertex AI	Chat	1.048.576	65.536	$0.00000025	$0.0000015
gemini-3.1-pro-preview	Google Vertex AI	Chat	1.048.576	65.536	$0.000002	$0.000012
gemini-3.5-flash	Google Vertex AI	Chat	1.048.576	65.536	$0.0000015	$0.000009
gemini-3.5-flash-lite	Google Vertex AI	Chat	1.048.576	65.536	$0.0000003	$0.0000025
gemini-3.6-flash	Google Vertex AI	Chat	1.048.576	65.536	$0.00000075	$0.00000375
gemini-3.8-flash	Google Vertex AI	Chat	1.048.576	65.536	$0.00000075	$0.00000375
gpt-3.5-turbo	OpenAI	Chat	16.385	4.096	$0.0000005	$0.0000015
gpt-4	OpenAI	Chat	8.192	4.096	$0.00003	$0.00006
gpt-4.1	OpenAI	Chat	1.047.576	32.768	$0.000002	$0.000008
gpt-4.1-mini	OpenAI	Chat	1.047.576	32.768	$0.0000004	$0.0000016
gpt-4.1-nano	OpenAI	Chat	1.047.576	32.768	$0.0000001	$0.0000004
gpt-4o	OpenAI	Chat	128.000	16.384	$0.0000025	$0.00001
gpt-4o-2024-05-13	OpenAI	Chat	128.000	4.096	$0.000005	$0.000015
gpt-4o-2024-08-06	OpenAI	Chat	128.000	16.384	$0.0000025	$0.00001
gpt-4o-azure	Azure OpenAI	Chat	128.000	16.384	$0.0000025	$0.00001
gpt-4o-mini	OpenAI	Chat	128.000	16.384	$0.00000015	$0.0000006
gpt-4o-mini-azure	Azure OpenAI	Chat	128.000	16.384	$0.00000015	$0.0000006
gpt-5	OpenAI	Chat	272.000	128.000	$0.00000125	$0.00001
gpt-5-mini	OpenAI	Chat	272.000	128.000	$0.00000025	$0.000002
gpt-5-nano	OpenAI	Chat	272.000	128.000	$0.00000005	$0.0000004
gpt-5.1	OpenAI	Chat	272.000	128.000	$0.00000125	$0.00001
gpt-5.1-azure	Azure OpenAI	Chat	272.000	128.000	$0.00000125	$0.00001
gpt-5.2	OpenAI	Chat	272.000	128.000	$0.00000175	$0.000014
gpt-5.4	OpenAI	Chat	1.050.000	128.000	$0.0000025	$0.000015
gpt-5.4-mini	OpenAI	Chat	272.000	128.000	$0.00000075	$0.0000045
gpt-5.4-nano	OpenAI	Chat	272.000	128.000	$0.0000002	$0.00000125
gpt-5.4-pro	OpenAI	Chat	1.050.000	128.000	$0.00003	$0.00018
gpt-5.5	OpenAI	Chat	1.050.000	128.000	$0.000005	$0.00003
gpt-5.5-pro	OpenAI	Chat	1.050.000	128.000	$0.00003	$0.00018
gpt-5.6-luna	OpenAI	Chat	922.000	128.000	$0.0000002	$0.0000012
gpt-5.6-sol	OpenAI	Chat	922.000	128.000	$0.000005	$0.00003
gpt-5.6-terra	OpenAI	Chat	922.000	128.000	$0.000002	$0.000012
gpt-6-astra	OpenAI	Chat	922.000	128.000	$0.00001	$0.00005
gpt-6-luna	OpenAI	Chat	922.000	128.000	$0.0000001	$0.0000005
gpt-6-sol	OpenAI	Chat	922.000	128.000	$0.000002	$0.00001
gpt-6.1-sol	OpenAI	Chat	922.000	128.000	$0.000002	$0.00001
o3	OpenAI	Chat	200.000	100.000	$0.000002	$0.000008
o3-mini	OpenAI	Chat	200.000	100.000	$0.0000011	$0.0000044
o4-mini	OpenAI	Chat	200.000	100.000	$0.0000011	$0.0000044
gemini-embedding-001	Google Vertex AI	Embedding	2.048	N/A	$0.00000015	-
gemini-embedding-2	Google Vertex AI	Embedding	8.192	N/A	$0.0000002	-
text-embedding-3-large	OpenAI	Embedding	8.191	N/A	$0.00000013	-
text-embedding-3-large-azure	Azure OpenAI	Embedding	8.191	N/A	$0.00000013	-
text-embedding-3-small	OpenAI	Embedding	8.191	N/A	$0.00000002	-
text-embedding-3-small-azure	Azure OpenAI	Embedding	8.191	N/A	$0.00000002	-
text-embedding-ada-002	OpenAI	Embedding	8.191	N/A	$0.0000001	-
text-embedding-ada-002-azure	Azure OpenAI	Embedding	8.191	N/A	$0.0000001	-
gemini-3-pro-image	Google Vertex AI	Geração de Imagens	65.536	32.768	$0.000002	$0.000012
gemini-3.1-flash-image	Google Vertex AI	Geração de Imagens	131.072	32.768	$0.0000005	$0.000003
gpt-image-1	OpenAI	Geração de Imagens	N/A	N/A	$0.000005	-
gpt-image-1-mini	OpenAI	Geração de Imagens	N/A	N/A	$0.000002	-
gpt-4o-mini-tts	OpenAI	Text to Speech	N/A	N/A	$0.0000006	$0.00001
� Using Single: one solver will work on your request.
Main · GPT-6.2 Sol | 57s
Invoked Skill: graphify
Searched
graphify-out/{graph.json,.graphify_python,GRAPH_REPORT.md}
Read
AGENTS.md
: 1-25
Read
002-avaliando-integra-o-lynn-proxy.md
: 1-80
Read
graphify-out
Read
LlmService.ts
: 125-171
Eu começaria com gpt-4o-mini no Hub e compararia com gpt-4.1-mini antes de definir o modelo padrão. A tabela esclarece dois pontos que estavam em aberto: a LYNN publica a janela de contexto e o preço por modelo. Ela não mostra, porém, quais modelos estão liberados na sua chave nem os limites de requisições e tokens por minuto.
 Modelo 
 US$ por milhão de tokens (entrada / saída) 
 Uso no Hub 
 gpt-4o-mini 
 0,15 / 0,60 
 Primeiro teste de conexão e referência de custo 
 gpt-4.1-mini 
 0,40 / 1,60 
 Comparar a qualidade das respostas sobre os produtos 
 gpt-6-luna 
 0,10 / 0,50 
 Candidato mais barato entre os três; confirmar compatibilidade com max_tokens e temperature, que o Hub envia hoje 
Em Configurações → LLM, use o provedor OpenAI, a URL https://proxy.lynn.totvs.ai sem /v1 e um modelo habilitado na sua chave. Para comparar, envie os mesmos trechos fictícios aos modelos: uma pergunta com resposta na fonte e outra sem. O melhor modelo para o Hub é o que responde com base nos trechos e sabe dizer quando a informação não está lá.
Não precisa migrar a base nem trocar os embeddings. O Hub continua fazendo a busca; a LYNN só recebe a pergunta e os trechos selecionados. Antes de usar dados reais, confirme com a LYNN a política de retenção, cache e uso para treinamento.
A troca desta conversa para GPT-6.2 Sol é independente do modelo configurado no Hub.
Fork Chat
•
Copilot Fusion High • 32.7 Credits
cliquei testar conectar, apareceu falaha ao conectar ao servidor
� Using Cascade: a solver will work on your request, followed by a review pass and fixes if needed.
Main · GPT-6.1 Sol | 51s
Review · GPT-6 Luna | 51s
Repair · Claude Opus 5.5 | 33 min 27 s
Invoked Skill: debug
Read Debug Session State
Listed Run Configurations
Searched
Falha ao conectar|falha ao conectar|handleNetworkError
Read
LlmService.ts
: 530-570
Ran
node -e "fetch('https://proxy.lynn.totvs.ai/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-4o-mini',messages:[{role:'user',content:'ping'}],max_tokens:5}),signal:AbortSignal.timeout(15000)}).then(r=>console.log(JSON.stringify({status:r.status,statusText:r.statusText}))).catch(e=>{console.log(JSON.stringify({name:e.name,message:e.message,causeCode:e.cause?.code,causeMessage:e.cause?.message}));process.exitCode=1})"
Searched
Falha ao conectar ao servidor|Falha ao conectar
Read
LlmService.ts
: 530-570
Searched
fetch\(|import .*fetch|net\.
Vou testar a conexão com o Proxy sem enviar a chave, para ver qual é o erro real que o Hub não mostra.
Ran
node -e "fetch('https://proxy.lynn.totvs.ai/chat/completions',{method:'POST'}).then(r=>console.log('HTTP',r.status)).catch(e=>console.log('ERRO',e.message,e.cause&&e.cause.code,e.cause&&e.cause.message))"; curl.exe -s -o NUL -w "curl HTTP %{http_code}\n" -X POST https://proxy.lynn.totvs.ai/chat/completions; Resolve-DnsName proxy.lynn.totvs.ai -ErrorAction SilentlyContinue | Select-Object -First 2 Name,IPAddress
O erro é de certificado: SELF_SIGNED_CERT_IN_CHAIN. O curl também falhou, então vou ver o motivo dele.
Ran
curl.exe -sv -o NUL -X POST https://proxy.lynn.totvs.ai/chat/completions 2>&1 | Select-String "SSL|schannel|issuer|subject|error|HTTP/" | Select-Object -First 12; curl.exe -s --ssl-no-revoke -o NUL -w "curl no-revoke HTTP %{http_code}\n" -X POST https://proxy.lynn.totvs.ai/chat/completions
O servidor responde quando o Windows valida o certificado. Vou ver qual Node o Electron do Hub usa.
Ran
node -v; (Get-Content package.json | ConvertFrom-Json).devDependencies.electron; node -p "typeof require('tls').getCACertificates"
O certificado da rede corporativa é confiável para o Windows, mas não para o Node, que o Hub usa por baixo. Vou testar se carregar os certificados do Windows no Node resolve.
Ran
@'
const tls=require('tls');
console.log('setDefault:',typeof tls.setDefaultCACertificates);
if(tls.setDefaultCACertificates){tls.setDefaultCACertificates([...tls.getCACertificates('default'),...tls.getCACertificates('system')]);}
fetch('https://proxy.lynn.totvs.ai/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).then(r=>console.log('HTTP',r.status)).catch(e=>console.log('ERR',e.cause&&e.cause.code||e.message));
'@ | node -
Q: Quer que eu altere o Hub para ele confiar automaticamente nos certificados do Windows (no app, no servidor e no MCP) e mostrar a causa real no erro do "Testar conexão"?
A: User selected: Sim, confiar nas CAs do Windows + mostrar causa real (Recomendado)
Vou olhar os três pontos de entrada e o tratamento de erro do LlmService.
Read
LlmService.ts
: 520-570
Searched
^import
Vou criar o utilitário com injeção do módulo tls para poder testar.
Created File
systemCa.ts
+79 -0
Created File
systemCa.test.ts
+55 -0
Agora atualizo o handleNetworkError e ligo o utilitário nos três pontos de entrada.
Edited File
LlmService.ts
+11 -1
Searched
^import
Edited File
LlmService.ts
+1 -0
Searched
^(import|} from)
Read
index.ts
: 43-52
Read
index.ts
: 100-108
Read
index.ts
: 80-90
Edited File
index.ts
+4 -0
Edited File
index.ts
+3 -0
Edited File
index.ts
+3 -0
Agora os testes do LlmService. Vou ver como os testes de erro de rede são feitos.
Searched
fetch failed|ECONNREFUSED|handleNetworkError
Read
LlmService.ts
: 140-175
Searched
testConnection|stubGlobal|mockRejected|^import|new LlmService
Read
LlmService.test.ts
: 140-210
Edited File
LlmService.test.ts
+36 -0
Ran
npx vitest run src/main/utils/systemCa.test.ts src/main/services/LlmService.test.ts 2>&1 | Select-Object -Last 40
Os testes passaram. Agora vou conferir os pontos de entrada e atualizar o FAQ e o CHANGELOG.
Searched
trustSystemCertificates|systemCa
Searched
Não lançado|^## \[
Searched
faqList|question:
Read
helpData.tsx
: 70-100
Read
CHANGELOG.md
: 1-12
Edited File
CHANGELOG.md
+4 -0
Edited File
helpData.tsx
+17 -0
Documentação atualizada; agora valido com build e testes.
Ran
npx vitest run src/main/utils/systemCa.test.ts src/main/services/LlmService.test.ts 2>&1 | Select-Object -Last 6; npm run build 2>&1 | Select-Object -Last 8
Read
systemCa.test.ts
: 1-20
Edited File
systemCa.test.ts
+2 -2
Ran
npx tsc --noEmit -p . 2>&1 | Select-Object -First 20; "TSC EXIT $LASTEXITCODE"; npx vitest run src/main/utils/systemCa.test.ts src/main/services/LlmService.test.ts 2>&1 | Select-Object -Last 6
A falha vinha da inspeção SSL da rede corporativa: o Node não confiava no certificado do proxy da empresa (SELF_SIGNED_CERT_IN_CHAIN). Ajustei para o Hub aceitar também os certificados instalados no Windows. A validação do certificado continua ligada.
Quando a conexão falhar, a mensagem agora mostra a causa real. O typecheck e os 25 testes passam; o npm run build completo ainda não foi rodado.
Para testar: feche o Hub, abra de novo e use o provedor OpenAI com:
•
URL base: https://proxy.lynn.totvs.ai (sem /v1)
•
Modelo: gpt-4o-mini
Se ainda falhar, o código do erro indica a causa:
•
401 ou 403: a chave ou o modelo não está liberado.
•
400: o nome do modelo está errado.