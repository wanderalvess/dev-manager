import { describe, expect, it } from 'vitest';
import { parseExpression, tokensToText } from './expressionParser';
import { parseStatements } from './scriptParser';
import { tokenizeScript } from './scriptTokens';
import { indexScriptUnit } from './scriptUnit';

const parse = (source: string) => parseStatements(tokenizeScript(source));
const types = (source: string) => parse(source).map((s) => s.type);

describe('tokenizeScript', () => {
  it('ignora os três tipos de comentário e mantém a linha', () => {
    const tokens = tokenizeScript("a // fim ' da linha\n{ bloco\n} b (* outro\n*) c");
    expect(tokens.map((t) => [t.value, t.line])).toEqual([['a', 1], ['b', 3], ['c', 4]]);
  });

  it('junta aspas dobradas e códigos de caractere num texto só', () => {
    expect(tokenizeScript("'d''água'#13#10'fim'").map((t) => t.value)).toEqual(["d'água\r\nfim"]);
  });

  it('não deixa uma aspa esquecida engolir as linhas seguintes', () => {
    expect(tokenizeScript("x := 'aberto\r\ny").map((t) => t.value)).toEqual(['x', ':=', 'aberto', 'y']);
  });

  it('separa intervalo, número decimal e hexadecimal', () => {
    expect(tokenizeScript('1..3 2.5 $1F').map((t) => t.value)).toEqual(['1', '..', '3', '2.5', '$1F']);
  });

  it('aceita nome com acento', () => {
    expect(tokenizeScript('Validação').map((t) => t.raw)).toEqual(['Validação']);
  });
});

describe('parseStatements', () => {
  it('lê os comandos que os projetos usam', () => {
    const source = `a := 1; F(x); if a then b else c; while a do b; for i := 1 to 3 do b; repeat b; until c;
      try b; except c; end; case a of 1, 2: b; 3..5: c; else d; end; with q do b; begin b; end; Exit;`;
    expect(types(source)).toEqual(['assign', 'call', 'if', 'while', 'for', 'repeat', 'try', 'case', 'with', 'block', 'jump']);
  });

  it('aceita ponto e vírgula antes do else', () => {
    expect(parse('if a then b; else c;')).toMatchObject([{ type: 'if', otherwise: { type: 'call' } }]);
  });

  it('marca só o trecho que não entende e segue no próximo comando', () => {
    const statements = parse('a;\nasm mov ax, 1; end;\nb ?? c;\nd;');
    expect(statements.map((s) => s.type)).toEqual(['call', 'unread', 'unread', 'call']);
    expect(statements[1]).toMatchObject({ line: 2, text: 'asm mov ax, 1; end' });
  });

  it('não perde o resto do bloco por causa de um comando ilegível', () => {
    expect(parse('begin a; b := ; c; end; d;')).toMatchObject([
      { type: 'block', body: [{ type: 'call' }, { type: 'unread' }, { type: 'call' }] },
      { type: 'call' }
    ]);
  });

  it('segue depois de um end sobrando', () => {
    expect(types('a; end; b;')).toEqual(['call', 'call']);
  });

  it('não estoura a pilha com código aninhado demais', () => {
    const depth = 20_000;
    expect(() => parse(`${'begin '.repeat(depth)}a;${' end;'.repeat(depth)}`)).not.toThrow();
    expect(parse(`x := ${'('.repeat(depth)}1${')'.repeat(depth)};`)).toMatchObject([{ type: 'unread' }]);
  });
});

describe('expressões', () => {
  it('respeita a precedência', () => {
    expect(parseExpression(tokenizeScript("1 + 2 * 3 = 7 and not a"))).toMatchObject({
      operator: 'and',
      left: { operator: '=', left: { operator: '+', right: { operator: '*' } } },
      right: { type: 'not' }
    });
  });

  it('lê objeto, índice e chamada encadeados', () => {
    expect(parseExpression(tokenizeScript("Aliases.App.Window('X', '*')[1].Texto"))).toMatchObject({
      type: 'chain',
      links: [{ name: 'Aliases' }, { name: 'App' }, { name: 'Window', args: [{ value: 'X' }, { value: '*' }], index: [{ value: 1 }] }, { name: 'Texto' }]
    });
  });

  it('devolve null para o que não é expressão', () => {
    expect(parseExpression(tokenizeScript(':='))).toBeNull();
  });

  it('remonta o texto da condição', () => {
    expect(tokensToText(tokenizeScript("not( a.Exists )and(b[1]<>'x')"))).toBe("not (a.Exists) and (b[1] <> 'x')");
  });
});

describe('indexScriptUnit', () => {
  const source = `
unit X;
procedure SoDeclarada; forward;
function Soma(a, b: Integer; const c: string = 'z'; var d): Integer;
var x: Integer;
begin
  if a then begin x := Obj.End; end;
end;

procedure Depois;
begin
end;`;

  it('lista procedimentos com linha, parâmetros e tipo', () => {
    const [soma, depois, ...others] = indexScriptUnit('C:/p/Script/Lib.sd', source);
    expect(others).toEqual([]);
    expect(soma).toMatchObject({ unit: 'Lib', name: 'Soma', line: 4, isFunction: true });
    expect(soma.parameters.map((p) => [p.name, p.fallback?.[0].value ?? null])).toEqual([['a', null], ['b', null], ['c', 'z'], ['d', null]]);
    expect(depois).toMatchObject({ name: 'Depois', line: 10, isFunction: false });
  });

  it('não confunde a propriedade End com o fim do bloco', () => {
    expect(indexScriptUnit('Lib.sd', source)[0].body()).toHaveLength(1);
  });
});
