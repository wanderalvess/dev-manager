# 0007 — LYNN como IA do Hub e MCP do Hub no servidor para o Garden

- **Data:** 2026-12-11
- **Status:** Parte 1 em andamento; parte 2 **pendente: aguardando o fim dos testes e um servidor para o MCP**.
- **Decisores:** mantenedor
- **Origem:** conversa com o agente de documentação da LYNN, em [docs/historico_chat_sobre_lynn.md](../historico_chat_sobre_lynn.md); issue [#17](https://github.com/wanderalvess/dev-manager/issues/17).

## Contexto

A LYNN é a plataforma de IA da própria TOTVS, e o Hub vai passar a ser da TOTVS. A LYNN oferece duas formas de integração, que funcionam em sentidos opostos:

| | Quem chama quem | Para que serve no Hub |
|---|---|---|
| **Proxy da LYNN** (`https://proxy.lynn.totvs.ai`) | O Hub chama a IA | Motor do Assistente IA do Hub. Chat, histórico e busca nos dados continuam no Hub; a LYNN só gera a resposta. |
| **Garden** (agentes, chat da LYNN) | O agente da LYNN chama o Hub | Quem usa o chat da LYNN pede, por exemplo, "gera a evidência da issue X", e o agente usa as tools do Hub. Liga-se pelo **MCP personalizado** (servidor por URL) ou pela **External API**. |

Nenhuma das duas substitui a outra: a parte 1 traz a LYNN para dentro do Hub, e a parte 2 leva o Hub para dentro da LYNN.

## Decisão

### Parte 1 — LYNN como IA do Hub (em andamento)

- Preset **LYNN (TOTVS)** no Assistente IA: tipo OpenAI, URL `https://proxy.lynn.totvs.ai` (sem `/v1`), modelo `gpt-4o-mini`, chave em Configurações (criptografada em repouso).
- O Hub confia nos certificados raiz do Windows (`src/main/utils/systemCa.ts`), porque a rede corporativa faz inspeção SSL.
- Pergunta "Como configurar a LYNN" na Central de Ajuda.

Falta:

- [ ] Teste de conexão com uma chave real, na rede da TOTVS.
- [ ] Comparar `gpt-4o-mini` com `gpt-4.1-mini` nas perguntas sobre os produtos.
- [x] Contar o uso do assistente por provedor (#12): tokens por provedor, modelo e origem em Configurações → Uso & privacidade → Uso de IA (tokens).
- [ ] Confirmar com a equipe da LYNN a retenção e o cache das mensagens: os modelos rodam na OpenAI, no Azure OpenAI e no Google Vertex AI.

### Parte 2 — MCP do Hub no servidor (pendente)

**Quando:** depois que os testes da parte 1 e das tools MCP terminarem.

**Objetivo:** disponibilizar o MCP do Hub num servidor, para mais pessoas usarem, inclusive pelos agentes do Garden.

**Ponto de partida:** hoje o MCP (`src/mcp/index.ts`) roda só por **stdio** na máquina de cada pessoa. O Garden roda na nuvem e cadastra servidores **por URL**, então não alcança o MCP local.

Passos:

1. **Perguntar à equipe da LYNN:**
   - O MCP personalizado aceita só URL pública, ou também um servidor na rede interna da TOTVS?
   - Quais transportes ele aceita (HTTP com streaming, SSE) e qual autenticação (Bearer, OAuth)?
   - A conexão é de cada usuário, como as outras integrações, ou fica no agente?
2. **Transporte HTTP:** adicionar ao `src/mcp/index.ts` o transporte Streamable HTTP do SDK, ao lado do stdio, que continua sendo o padrão local.
3. **Autenticação:** exigir um token por pessoa ou o OAuth da TOTVS, se o Garden aceitar. Nunca deixar o servidor aberto sem autenticação.
4. **Escopo das tools:** no servidor, começar com `HUB_MCP_MODE=readonly` (`src/mcp/toolSafety.ts`). As tools de deploy, Karaf, Docker, banco e comando livre (`DESTRUCTIVE_TOOLS`) dependem da máquina e do ambiente de cada pessoa e não fazem sentido num servidor compartilhado. Avaliar uma a uma quais tools de leitura ainda fazem sentido fora da máquina local, como Jira, ajuda e roteiros de evidência.
5. **Credenciais:** Jira e banco usam hoje a configuração local de cada pessoa. No servidor, cada usuário precisa usar a própria credencial, nunca uma conta compartilhada.
6. **Hospedagem:** escolher o servidor na infraestrutura da TOTVS, com HTTPS e logs de auditoria sem conteúdo, como pede a decisão 0001.
7. **Teste no Garden:** cadastrar o MCP personalizado, criar um agente privado, testar com um grupo pequeno e só depois compartilhar.

## Consequências

- Sem a parte 2, o Garden não usa as tools do Hub; o Hub continua funcionando normalmente com a LYNN pelo Proxy.
- Um MCP em servidor muda o modelo de segurança: deixa de ser "a pessoa controla a própria máquina" e passa a ser um serviço compartilhado. Por isso o modo somente leitura e a autenticação vêm primeiro.
- Enquanto o repositório for público, nenhuma URL interna nem chave do servidor entra no código.
