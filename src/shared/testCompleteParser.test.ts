import { describe, expect, it } from 'vitest';
import { buildTestCompleteRun, classifyLogError, normalizeLogPartName, parseLogScript, stripLogHtml } from './testCompleteParser';

const testLog = (href: string) => ({ name: 'Keyword Test Log [x]', providers: [{ href }] });
const build = (root: unknown, parts: Record<string, unknown> = {}) =>
  buildTestCompleteRun(root, { fileName: 'log.mht', read: (name) => parts[name] });

describe('normalizeLogPartName', () => {
  it('iguala as formas em que a mesma parte aparece no log', () => {
    for (const form of ['http://localhost/Pasta/Log 1.js', 'https://PC-01:8080/pasta/log%201.js', './pasta/LOG%201.js', '/pasta/log 1.js?v=2']) {
      expect(normalizeLogPartName(form)).toBe('pasta/log 1.js');
    }
    expect(normalizeLogPartName('100%.js')).toBe('100%.js');
  });
});

describe('parseLogScript', () => {
  it('extrai o JSON mesmo com vírgula, parêntese e aspas no nome da parte', () => {
    expect(parseLogScript('\ufeff_json_loaded("a, (b) \\"c\\".js", {"x": "f(1), g"});\r\n')).toEqual({ x: 'f(1), g' });
  });
  it('recusa conteúdo que não é uma chamada com dados', () => {
    expect(() => parseLogScript('sem dados')).toThrow();
    expect(() => parseLogScript('f("a", alert(1))')).toThrow();
  });
});

describe('classifyLogError', () => {
  const detail = (text: string, Message = 'Divergência') => classifyLogError({ Message, AdditionalInfo: { text } });

  it('lê campo, esperado e gravado, com o valor inteiro', () => {
    const long = 'x'.repeat(5000);
    expect(detail(`<b>CODCOB</b> da parcela Valor esperado: ${long}<br>Valor gravado: `)).toEqual({
      kind: 'divergence', field: 'CODCOB', expected: long, actual: '', message: 'Divergência'
    });
  });
  it('prefere o campo citado no checkpoint', () => {
    expect(detail('Tabela Valor esperado: 1 Valor gravado: 2', 'Checkpoint VLTOTAL falhou')).toMatchObject({ field: 'VLTOTAL' });
  });
  it('deixa o campo vazio quando o log não o informa', () => {
    expect(detail('Valor esperado: 1 Valor gravado: 2')).toMatchObject({ kind: 'divergence', field: '' });
  });
  it('trata como outro erro o que não tem os dois valores', () => {
    expect(detail('Valor esperado: 1')).toEqual({ kind: 'other', message: 'Divergência' });
    expect(classifyLogError({ Message: 'Objeto sumiu', AdditionalInfo: null })).toEqual({ kind: 'other', message: 'Objeto sumiu' });
    expect(classifyLogError(null)).toEqual({ kind: 'other', message: '' });
  });
  it('responde rápido a texto malformado e enorme', () => {
    const start = performance.now();
    detail(`${'<'.repeat(200000)}${' '.repeat(200000)}Valor esperado:${' '.repeat(200000)}`);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe('stripLogHtml', () => {
  it('tira as marcas e desfaz as entidades uma vez só', () => {
    expect(stripLogHtml('<i>a</i>&nbsp;&lt;b&gt; &amp;lt;')).toBe('a  <b> &lt;');
  });
});

describe('buildTestCompleteRun', () => {
  it('trata como cenário só o nó com log de teste e tira a suíte repetida do caminho', () => {
    const run = build({
      name: 'SUITE',
      children: [{
        name: 'SUITE',
        children: [{ name: ' Venda ', children: [{ name: ' C1 ', status: 1, children: [testLog('http://h/a.js'), { name: 'Anexo' }] }] }, { name: 'Grupo vazio' }]
      }]
    }, { 'a.js': { items: [{ Type: 'Error', Message: 'x' }, { Type: 'Warning', Message: 'y' }] } });
    expect(run.scenarios).toEqual([{ name: 'C1', areas: ['Venda'], status: 'warning', errors: [{ kind: 'other', message: 'x' }] }]);
  });

  it('não conta como aprovado um status que o Hub não conhece', () => {
    const scenario = (status?: number) => ({ name: 'C', status, children: [testLog('a.js')] });
    expect(build({ children: [scenario(9), scenario(undefined)] }, { 'a.js': {} }).scenarios.map((s) => s.status)).toEqual(['other', 'other']);
  });

  it('aceita log sem datas e raiz inesperada', () => {
    expect(build({ name: 'S' })).toMatchObject({ suite: 'S', startedAt: null, durationMinutes: null, errorMessages: null, scenarios: [] });
    expect(build([1, 2])).toMatchObject({ suite: '', scenarios: [] });
  });

  it('ignora provedor que não é texto do log, como a imagem da tela', () => {
    const run = build({ children: [{ name: 'C', status: 0, children: [testLog('tela.png')] }] });
    expect(run.scenariosWithoutDetail).toBe(0);
  });
});
