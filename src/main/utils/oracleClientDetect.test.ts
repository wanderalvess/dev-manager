import { describe, expect, it } from 'vitest';
import { detectOracleClient, findOracleClients, hasVcRuntime, type OracleClientFs } from './oracleClientDetect';

function fakeFs(files: string[], dirs: Record<string, string[]> = {}): OracleClientFs {
  const set = new Set(files.map((f) => f.toLowerCase()));
  return { isFile: (f) => set.has(f.toLowerCase()), listDirs: (d) => dirs[d] ?? [] };
}

describe('findOracleClients', () => {
  it('acha a pasta instantclient com oci.dll e ignora a sem oci.dll', () => {
    const io = fakeFs(['C:\\oracle\\instantclient_19_25\\oci.dll'], { 'C:\\oracle': ['instantclient_19_25', 'instantclient_vazio', 'outra'] });
    expect(findOracleClients({ SystemDrive: 'C:' }, io)).toEqual([{ dir: 'C:\\oracle\\instantclient_19_25', source: 'folder' }]);
  });
  it('acha pelo PATH e pelo ORACLE_HOME sem repetir', () => {
    const io = fakeFs(['C:\\ic\\oci.dll', 'C:\\ora\\bin\\oci.dll']);
    const out = findOracleClients({ PATH: 'C:\\Windows;C:\\ic\\;c:\\IC', ORACLE_HOME: 'C:\\ora', SystemDrive: 'C:' }, io);
    expect(out.map((c) => [c.dir, c.source])).toEqual([['C:\\ic', 'path'], ['C:\\ora\\bin', 'oracle-home']]);
  });
  it('sem nada instalado, lista vazia', () => {
    expect(findOracleClients({ SystemDrive: 'C:' }, fakeFs([]))).toEqual([]);
  });
});

describe('hasVcRuntime / detectOracleClient', () => {
  it('olha o vcruntime140.dll do System32', () => {
    expect(hasVcRuntime({ SystemRoot: 'C:\\Windows' }, fakeFs(['C:\\Windows\\System32\\vcruntime140.dll']))).toBe(true);
    expect(hasVcRuntime({ SystemRoot: 'C:\\Windows' }, fakeFs([]))).toBe(false);
  });
  it('junta as duas respostas', () => {
    const io = fakeFs(['C:\\Windows\\System32\\vcruntime140.dll']);
    expect(detectOracleClient({ SystemRoot: 'C:\\Windows', SystemDrive: 'C:' }, io)).toEqual({ supported: true, clients: [], vcRuntime: true });
  });
});
