import { describe, expect, it } from 'vitest';
import { recordingFileBase } from './rdpRecordingName';

const when = new Date(2026, 11, 21, 9, 5, 7);

describe('recordingFileBase', () => {
  it('usa o nome do servidor e a data e hora locais', () => {
    expect(recordingFileBase('Matcon', when)).toBe('Matcon_2026-12-21_090507');
  });

  it('tira acento e caractere de caminho, que não podem virar nome de arquivo', () => {
    expect(recordingFileBase('Homologação ..\\..\\x/y:z', when)).toBe('Homologacao-x-y-z_2026-12-21_090507');
  });

  it('sem nome usa um rótulo padrão', () => {
    expect(recordingFileBase('   ', when)).toBe('sessao-rdp_2026-12-21_090507');
    expect(recordingFileBase(undefined, when)).toBe('sessao-rdp_2026-12-21_090507');
  });

  it('limita o tamanho do nome', () => {
    expect(recordingFileBase('a'.repeat(200), when).split('_')[0]).toHaveLength(40);
  });
});
