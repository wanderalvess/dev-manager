// Servidor MCP falso (stdio) para os testes: mesmas tools e mesmo diálogo de autorização do MCP do Zephyr, sem rede.
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

const TOOLS = ['zephyr_sync_project_config', 'list_priorities', 'list_folders', 'create_test_cases', 'create_test_cycle'];
const field = { name: 'Jornada', type: 'MULTI_CHOICE_SELECT_LIST', required: true, options: ['Caixa', 'Estoque'] };
const server = new Server({ name: 'fake-zephyr', version: '1.0.0' }, { capabilities: { tools: {} } });
const ok = (data) => ({ content: [{ type: 'text', text: JSON.stringify(data) }] });
const fail = (text) => ({ isError: true, content: [{ type: 'text', text }] });

async function confirm(message) {
  const timeout = Number(process.env.FAKE_CONFIRM_TIMEOUT ?? 60_000);
  const res = await server.elicitInput(
    { message, requestedSchema: { type: 'object', properties: { autorizacao: { type: 'string', title: 'Autorização', enum: ['Sim, li e autorizo', 'Não autorizo'] } }, required: ['autorizacao'] } },
    { timeout }
  );
  return res.action === 'accept' && res.content?.autorizacao === 'Sim, li e autorizo';
}

server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: TOOLS.map((name) => ({ name, inputSchema: { type: 'object' } })) }));
server.setRequestHandler(CallToolRequestSchema, async ({ params: { name, arguments: a } }) => {
  try {
    if (name === 'zephyr_sync_project_config') return ok({ path: a.workspacePath, fields: { TEST_CASE: [field], TEST_RUN: [] }, defaults: { TEST_CASE: { Jornada: ['Caixa'] }, TEST_RUN: {} } });
    if (name === 'list_priorities') return ok([{ name: 'Alta', isDefault: false }]);
    if (name === 'list_folders') return fail('Erro no servidor do Zephyr (500)');
    if (!(await confirm(`Você leu e autoriza subir para o Zephyr?\n\n${name}`))) return fail('Upload cancelado: nada foi criado no Zephyr.');
    if (name === 'create_test_cases') return ok({ created: a.cases.map((c, i) => ({ index: i + 1, item: c.name, key: `${a.projectKey}-T${i + 1}` })), failed: [] });
    return ok({ key: `${a.projectKey}-C1` });
  } catch (err) {
    return fail(`Upload cancelado: ${err.message}`);
  }
});
await server.connect(new StdioServerTransport());
