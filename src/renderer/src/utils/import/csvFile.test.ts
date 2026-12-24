import { describe, expect, it } from 'vitest';
import { decodeText, detectDelimiter, parseCsv } from './csvFile';
import { sheetTable } from './sheet';

const cells = (text: string, delimiter = ';') => parseCsv(text, delimiter).map((r) => r.cells);

describe('decodeText', () => {
  it('UTF-8, com e sem BOM, e o padrão antigo do Windows', () => {
    expect(decodeText(new TextEncoder().encode('São João'))).toBe('São João');
    expect(decodeText(new Uint8Array([0xef, 0xbb, 0xbf, 0x41]))).toBe('A');
    expect(decodeText(new Uint8Array([0x53, 0xe3, 0x6f]))).toBe('São');
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0x41, 0x00]))).toBe('A');
  });
});

describe('parseCsv', () => {
  it('aspas protegem separador, quebra de linha e aspas', () => {
    expect(cells('a;"b;c";"d ""x"" e"\r\n1;"duas\nlinhas";3')).toEqual([
      ['a', 'b;c', 'd "x" e'],
      ['1', 'duas\nlinhas', '3']
    ]);
  });
  it('vazio é null, e linha em branco sai sem mudar a contagem', () => {
    expect(parseCsv('a;b\n\n1;\n;;\n2;x', ';')).toEqual([
      { line: 1, cells: ['a', 'b'] },
      { line: 3, cells: ['1', null] },
      { line: 5, cells: ['2', 'x'] }
    ]);
  });
  it('a linha é a do arquivo mesmo depois de um texto com quebra', () => {
    expect(parseCsv('a\n"x\ny"\nz', ';').map((r) => r.line)).toEqual([1, 2, 4]);
  });
  it('aspas no meio do texto são texto, e aspas sem fim não perdem o resto', () => {
    expect(cells('TV 32" LED;2')).toEqual([['TV 32" LED', '2']]);
    expect(cells('1;"sem fim')).toEqual([['1', 'sem fim']]);
  });
});

describe('detectDelimiter', () => {
  it('acha o separador, mesmo com vírgula decimal', () => {
    expect(detectDelimiter('COD;PRECO\n1;10,50\n2;3,99')).toBe(';');
    expect(detectDelimiter('COD,NOME\n1,"a;b;c"\n2,x')).toBe(',');
    expect(detectDelimiter('COD\tNOME\n1\tx')).toBe('\t');
    expect(detectDelimiter('sep=|\nA|B')).toBe('|');
    expect(detectDelimiter('SOUMA\n1')).toBe(';');
  });
  it('a linha sep= não vira dado', () => {
    expect(parseCsv('sep=;\nA;B', ';')).toEqual([{ line: 2, cells: ['A', 'B'] }]);
  });
});

describe('sheetTable', () => {
  const sheet = { name: 'x', rows: [{ line: 1, cells: ['COD', null] }, { line: 2, cells: ['1', '2', '3'] }] };
  it('nomeia coluna sem cabeçalho', () => {
    expect(sheetTable(sheet, true).headers).toEqual(['COD', 'Coluna 2', 'Coluna 3']);
    expect(sheetTable(sheet, true).rows).toHaveLength(1);
    expect(sheetTable(sheet, false).rows).toHaveLength(2);
  });
});
