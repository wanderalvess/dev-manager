import fs from 'fs';
import path from 'path';

/** Usada só se o package.json não puder ser lido. Não é uma versão real, então não precisa mudar a cada release. */
export const UNKNOWN_VERSION = '0.0.0';

/** Versão do app para os processos em Node puro (servidor web e MCP), que não têm o `app.getVersion()` do Electron. */
export function readPackageVersion(rootDir: string): string {
  try {
    const { version } = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));
    return typeof version === 'string' && version ? version : UNKNOWN_VERSION;
  } catch {
    return UNKNOWN_VERSION;
  }
}
