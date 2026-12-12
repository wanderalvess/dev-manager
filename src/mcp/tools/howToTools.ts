import fs from 'fs';
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { getKarafSshPort, type AppSettings } from '../../shared/types';
import { resolveJiraSources } from '../../shared/integrationCredentials';
import { pickJiraSource } from '../../shared/jiraToday';
import { buildHowTo, type HowToFacts } from '../../shared/howToGuides';

interface HowToToolDeps {
  getSettings: () => AppSettings;
  isKarafRunning: (port: number) => Promise<boolean>;
  countApiScenarios: () => Promise<number>;
  evidenceDir: string;
  ok: (data: unknown) => unknown;
}

/** Fatos de leitura para a conferência: configuração, porta do Karaf e cenários salvos. Falha em um não derruba a resposta. */
export async function collectHowToFacts(deps: Omit<HowToToolDeps, 'ok'>): Promise<HowToFacts> {
  const settings = deps.getSettings();
  const port = getKarafSshPort(settings);
  const [karafRunning, apiScenarios] = await Promise.all([
    deps.isKarafRunning(port).catch(() => false),
    deps.countApiScenarios().catch(() => 0)
  ]);
  return {
    karafRunning,
    karafSshPort: port,
    jdkPath: settings.jdkPath || undefined,
    jdkExists: Boolean(settings.jdkPath && fs.existsSync(settings.jdkPath)),
    jiraConfigured: Boolean(pickJiraSource(resolveJiraSources(settings))),
    dbConnections: (settings.databaseConnections ?? []).map((c) => c.name),
    deployProfiles: (settings.deployProfiles ?? []).map((p) => p.name),
    apiScenarios,
    evidenceDir: deps.evidenceDir
  };
}

export function registerHowToTools(server: McpServer, deps: HowToToolDeps): void {
  server.registerTool(
    'help_get_how_to',
    {
      title: 'Como fazer (com conferência do ambiente)',
      description:
        'Só leitura. Use quando o usuário perguntar COMO fazer algo no Hub, ex.: "como posso gerar evidência?", "o que preciso para gerar evidência dev?", "como planejo o teste de uma issue?". Devolve o resumo, os pré-requisitos conferidos agora nesta máquina (Karaf rodando, JDK do build, perfil de deploy, conexão de banco, token do Jira, cenários salvos) com status ok/falta/opcional e como resolver cada um, o passo a passo e exemplos de pedido. Responda ao usuário com isso; se algo estiver "falta", comece por ali.',
      inputSchema: {
        topico: z
          .enum(['gerar_evidencia', 'planejar_teste'])
          .optional()
          .describe('gerar_evidencia (padrão): deploy, cenários e evidência dev; planejar_teste: ler a issue e montar o plano sem executar')
      }
    },
    async ({ topico }) => deps.ok(buildHowTo(topico ?? 'gerar_evidencia', await collectHowToFacts(deps))) as never
  );
}
