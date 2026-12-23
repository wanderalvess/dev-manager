import { describe, expect, it } from 'vitest';
import { fakeXls } from '../testing/fakeXls';
import type { FakeCell } from '../testing/fakeXls';
import { openXls, XlsError } from './xlsReader';

const read = (rows: FakeCell[][], options = {}) => openXls(fakeXls([{ name: 'Aba', rows }], options)).readSheet('Aba');

describe('leitor de .xls', () => {
  it('lê textos, números, lógicos, erros e resultados de fórmula', () => {
    expect(
      read([
        ['TEXTO', 'Ação €', '0001'],
        [1, -7, 2.625],
        [7891234567895, true, false],
        [{ error: 7 }, { error: 0x2a }, { formula: 'junto' }],
        [{ formula: 10.5 }, { formula: true }, null]
      ])
    ).toEqual([
      ['TEXTO', 'Ação €', '0001'],
      ['1', '-7', '2,625'],
      ['7891234567895', 'True', 'False'],
      ['#DIV/0!', '#N/A', 'junto'],
      ['10,5', 'True', '']
    ]);
  });

  it('mostra datas como datas, com hora só quando há', () => {
    expect(read([[{ date: 46001 }, { date: 46001.5 }, { date: 0.75 }, { date: 1 }]])).toEqual([['10/12/2025', '10/12/2025 12:00:00', '18:00:00', '01/01/1900']]);
    expect(read([[{ date: 44539 }]], { from1904: true })).toEqual([['10/12/2025']]);
  });

  it('reconhece data em formato próprio, e não confunde número com data', () => {
    expect(read([[{ date: 46001, format: 'yyyy-mm-dd' }]])).toEqual([['10/12/2025']]);
    expect(read([[{ date: 46001, format: '"dias" #,##0.00 [Red]' }]])).toEqual([['46001']]);
  });

  it('mantém as posições com linhas e colunas vazias', () => {
    expect(read([['A', null, 'C'], [], [null, 'x']])).toEqual([['A', '', 'C'], [], ['', 'x', '']]);
    expect(read([])).toEqual([]);
  });

  it('junta textos divididos entre blocos, estreitos e largos', () => {
    const rows = Array.from({ length: 40 }, (_, i) => [`${i} ${'á'.repeat(i * 3)}`, `€${i} ${'x'.repeat(i * 2)}`]);
    expect(read(rows, { maxRecord: 97 })).toEqual(rows);
  });

  it('lê arquivo maior que 4 KB, que usa outro tipo de setor', () => {
    const rows = Array.from({ length: 3000 }, (_, i) => [`linha ${i}`, i, i + 0.5]);
    const sheet = read(rows)!;
    expect(sheet).toHaveLength(3000);
    expect(sheet[2999]).toEqual(['linha 2999', '2999', '2999,5']);
  });

  it('acha a aba sem diferenciar maiúsculas; null quando não existe', () => {
    const workbook = openXls(fakeXls([{ name: 'Dados', rows: [['a']] }, { name: 'Outra', rows: [['b']] }]));
    expect(workbook.sheetNames).toEqual(['Dados', 'Outra']);
    expect(workbook.readSheet('OUTRA')).toEqual([['b']]);
    expect(workbook.readSheet('Falta')).toBeNull();
  });

  it.each([
    ['protegida por senha', () => fakeXls([{ name: 'A', rows: [['a']] }], { password: true })],
    ['formato do Excel anterior ao 97', () => fakeXls([{ name: 'A', rows: [['a']] }], { stream: 'Book' })],
    ['está no formato .xlsx, e o projeto usa .xls', () => Buffer.from('PK\u0003\u0004')],
    ['não é uma planilha do Excel', () => Buffer.from('<html>')],
    ['não é uma planilha do Excel', () => Buffer.alloc(0)]
  ])('explica: %s', (message, file) => expect(() => openXls(file())).toThrow(new XlsError(message)));

  it('recusa célula em posição que o formato não permite, em vez de montar uma grade gigante', () => {
    const file = fakeXls([{ name: 'A', rows: [[1]] }]);
    const cell = file.lastIndexOf(Buffer.from([0x7e, 0x02, 10, 0])) + 4;
    file.writeUInt16LE(65535, cell);
    file.writeUInt16LE(65535, cell + 2);
    expect(() => openXls(file).readSheet('A')).toThrow('coluna fora do limite');
  });

  it('arquivo cortado ou com bytes trocados dá erro, e nunca trava', () => {
    const file = fakeXls([{ name: 'A', rows: Array.from({ length: 300 }, (_, i) => [`texto ${i}`, i]) }]);
    let seed = 7;
    const random = (max: number) => (seed = (seed * 48271) % 2147483647) % max;
    const attempt = (broken: Buffer) => {
      try {
        openXls(broken).readSheet('A');
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
      }
    };
    const started = Date.now();
    for (let i = 0; i < 300; i++) {
      attempt(file.subarray(0, random(file.length)));
      const broken = Buffer.from(file);
      for (let n = 0; n < 6; n++) broken[random(broken.length)] = random(256);
      attempt(broken);
    }
    expect(Date.now() - started).toBeLessThan(20_000);
  });
});
