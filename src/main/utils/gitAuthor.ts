import type { SupportAuthor } from '../../shared/supportTicket';
import { execFileAsync } from './security';

type RunGit = (args: string[]) => Promise<{ stdout: string | Buffer }>;

const runGit: RunGit = (args) => execFileAsync('git', args, { timeout: 3000, windowsHide: true });

/** Nome e e-mail globais do Git desta máquina. Sem Git ou sem nome configurado devolve `undefined`, nunca lança. */
export async function readGitAuthor(run: RunGit = runGit): Promise<SupportAuthor | undefined> {
  const get = (key: string) =>
    run(['config', '--global', '--get', key]).then(
      (r) => String(r.stdout).trim(),
      () => ''
    );
  const [name, contact] = await Promise.all([get('user.name'), get('user.email')]);
  return name ? { name, contact } : undefined;
}
