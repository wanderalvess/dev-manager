import { app, ipcMain } from 'electron';
import os from 'os';
import path from 'path';
import type { AssistantId } from '../../../shared/assistantConnect';
import { AssistantConnectService } from '../../services/assistant/AssistantConnectService';
import { claudeRunner, findClaudeExe } from '../../services/assistant/claudeCodeCli';
import { probeHubMcp } from '../../services/assistant/hubMcpProbe';

function createService(): AssistantConnectService {
  const home = os.homedir();
  const claudeExe = findClaudeExe(process.env, home);
  const installed = app.isPackaged && !process.env.PORTABLE_EXECUTABLE_DIR;
  return new AssistantConnectService({
    home,
    appData: process.env.APPDATA || path.join(home, 'AppData', 'Roaming'),
    localAppData: process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'),
    claudeConfigDir: process.env.CLAUDE_CONFIG_DIR,
    exe: process.execPath,
    script: path.join(process.resourcesPath, 'app.asar', 'dist-mcp', 'dev-manager-mcp.mjs'),
    unavailable: installed ? undefined : 'Disponível só no Hub instalado pelo Setup: a versão portátil e a de desenvolvimento não têm um caminho fixo para o assistente usar.',
    claude: claudeExe ? claudeRunner(claudeExe) : null,
    probe: probeHubMcp
  });
}

/** Registro do MCP do Hub nos assistentes de IA. Canais: assistant-connect:* */
export function registerAssistantConnectHandlers(): void {
  ipcMain.handle('assistant-connect:state', () => createService().state());
  ipcMain.handle('assistant-connect:connect', (_, id: AssistantId, readOnly: boolean) => createService().connect(id, readOnly === true));
}
