import { deflateRawSync } from 'zlib';
import { describe, expect, it } from 'vitest';
import { buildXlsx, buildZip } from '../databaseExportUtils';
import { openZip } from './unzip';
import { excelDateText, openXlsx } from './xlsxFile';

const RELS = (targets: string[]) => `<Relationships>${targets.map((t, i) => `<Relationship Id="rId${i + 1}" Type="x" Target="${t}"/>`).join('')}</Relationships>`;
const book = (sheet: string, extra: Array<{ name: string; content: string }> = [], sheets = '<sheet name="Preços &amp; cia" sheetId="1" r:id="rId1"/>', pr = '') =>
  buildZip([
    { name: 'xl/workbook.xml', content: `<workbook>${pr}<sheets>${sheets}</sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', content: RELS(['worksheets/sheet1.xml', '/xl/worksheets/sheet2.xml']) },
    { name: 'xl/worksheets/sheet1.xml', content: `<worksheet><sheetData>${sheet}</sheetData></worksheet>` },
    ...extra
  ]);
const read = async (bytes: Uint8Array, index = 0) => (await openXlsx(bytes)).readSheet(index);

/** ZIP de um arquivo só, comprimido como o Excel grava. */
function deflatedZip(name: string, content: string): Uint8Array {
  const data = deflateRawSync(Buffer.from(content));
  const file = Buffer.from(name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(file.length, 26);
  const entry = Buffer.alloc(46);
  entry.writeUInt32LE(0x02014b50, 0);
  entry.writeUInt16LE(8, 10);
  entry.writeUInt32LE(data.length, 20);
  entry.writeUInt16LE(file.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(30 + file.length + data.length, 16);
  return new Uint8Array(Buffer.concat([local, file, data, entry, file, end]));
}

describe('openXlsx', () => {
  it('lê o que o próprio Hub exporta', async () => {
    const dated = await read(buildXlsx(['D'], [{ D: '2026-12-25 00:00:00' }, { D: '2026-12-31 23:59:58' }], { localDate: (_c, v) => v as string }));
    expect(dated.rows.slice(1).map((r) => r.cells[0])).toEqual(['2026-12-25', '2026-12-31 23:59:58']);

    const sheet = await read(buildXlsx(['COD', 'NOME'], [{ COD: 7, NOME: 'São <b> & "x"' }, { COD: 1.5, NOME: null }]));
    expect(sheet.rows).toEqual([
      { line: 1, cells: ['COD', 'NOME'] },
      { line: 2, cells: [7, 'São <b> & "x"'] },
      { line: 3, cells: [1.5] }
    ]);
  });

  it('texto compartilhado, formatado em trechos, e células puladas', async () => {
    const shared = { name: 'xl/sharedStrings.xml', content: '<sst><si><t>A</t></si><si><r><t xml:space="preserve">Rio </t></r><r><t>Verde</t></r><rPh><t>x</t></rPh></si></sst>' };
    const sheet = await read(book('<row r="3"><c r="B3" t="s"><v>1</v></c><c r="AA3" t="b"><v>1</v></c></row><row r="9"/>', [shared]));
    expect(sheet.name).toBe('Preços & cia');
    expect(sheet.rows).toHaveLength(1);
    expect(sheet.rows[0].line).toBe(3);
    expect(sheet.rows[0].cells.slice(0, 3)).toEqual([null, 'Rio Verde', null]);
    expect(sheet.rows[0].cells[26]).toBe(1);
  });

  it('data pelo formato da célula, inclusive o do WPS, e não confunde moeda com data', async () => {
    const styles = {
      name: 'xl/styles.xml',
      content:
        '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="dd/mm/yyyy\\ hh:mm"/><numFmt numFmtId="165" formatCode="[$R$-416]\\ #,##0.00;[Red]0&quot; dias&quot;"/></numFmts>' +
        '<cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/><xf numFmtId="165"/><xf numFmtId="58"/></cellXfs></styleSheet>'
    };
    const row = '<row r="1"><c r="A1" s="1"><v>46380</v></c><c r="B1" s="2"><v>46380.4375</v></c><c r="C1" s="3"><v>46380</v></c><c r="D1" s="0"><v>0.30000000000000004</v></c><c r="E1" s="4"><v>46380</v></c></row>';
    expect((await read(book(row, [styles]))).rows[0].cells).toEqual(['2026-12-24', '2026-12-24 10:30:00', 46380, 0.3, '2026-12-24']);
  });

  it('escolhe a aba e ignora as ocultas', async () => {
    const second = { name: 'xl/worksheets/sheet2.xml', content: '<worksheet><sheetData><row><c><v>2</v></c><c t="str"><f>A1</f><v>f</v></c></row></sheetData></worksheet>' };
    const file = await openXlsx(book('<row><c><v>1</v></c></row>', [second], '<sheet name="A" state="hidden" r:id="rId1"/><sheet name="B" r:id="rId2"/>'));
    expect(file.sheetNames).toEqual(['B']);
    expect((await file.readSheet(0)).rows).toEqual([{ line: 1, cells: [2, 'f'] }]);
  });

  it('recusa o que não é planilha', async () => {
    await expect(openXlsx(new TextEncoder().encode('COD;NOME'))).rejects.toThrow('não é um .xlsx válido');
    await expect(openXlsx(buildZip([{ name: 'word/document.xml', content: '<x/>' }]))).rejects.toThrow('não é uma planilha');
  });
});

describe('openZip', () => {
  it('descompacta, e para quando o conteúdo passa do limite', async () => {
    const zip = deflatedZip('a.xml', 'á'.repeat(5000));
    expect(await openZip(zip).text('a.xml')).toBe('á'.repeat(5000));
    await expect(openZip(zip, 2000).text('a.xml')).rejects.toThrow('grande demais');
  });
});

describe('excelDateText', () => {
  it('dia, hora e as duas bases do Excel', () => {
    expect(excelDateText(1, false)).toBe('1900-01-01');
    expect(excelDateText(59, false)).toBe('1900-02-28');
    expect(excelDateText(61, false)).toBe('1900-03-01');
    expect(excelDateText(0.5, false)).toBe('12:00:00');
    expect(excelDateText(46380.999988426, false)).toBe('2026-12-24 23:59:59');
    expect(excelDateText(0, true)).toBe('1904-01-01');
  });
});
