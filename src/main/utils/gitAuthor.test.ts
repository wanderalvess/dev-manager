import { describe, expect, it } from 'vitest';
import { readGitAuthor } from './gitAuthor';

describe('readGitAuthor', () => {
  it('lê nome e e-mail', async () => {
    const run = async (args: string[]) => ({ stdout: args.includes('user.name') ? 'Ana Lima\n' : 'ana@example.invalid\n' });
    expect(await readGitAuthor(run)).toEqual({ name: 'Ana Lima', contact: 'ana@example.invalid' });
  });

  it('sem Git ou sem nome não sugere nada', async () => {
    expect(await readGitAuthor(() => Promise.reject(new Error('ENOENT')))).toBeUndefined();
  });
});
