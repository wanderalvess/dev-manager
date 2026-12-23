// Frases do passo a passo do TestComplete: o que a automação faz, dito para quem vai repetir à mão.
import type { TestCompleteStepAction } from '../../../shared/testCompleteStepTypes';
import { fillUnknowns, showUnknowns } from '../../../shared/testCompleteUnknown';

/** Pedaço de uma frase; a tela escolhe como mostrar cada tipo. */
export type StepPiece = string | { key: string } | { value: string } | { field: string; technical: string | null; target: string };

export interface StepLine {
  pieces: StepPiece[];
  /** Quando a ação só acontece em alguns casos; null quando acontece sempre. */
  condition: string | null;
  /** Mensagem do próprio script, mostrada como explicação. */
  note: boolean;
}

export interface StepTextOptions {
  fieldNames: Record<string, string>;
  values: ReadonlyMap<string, string>;
}

/** Preenche o que a pessoa informou; o que falta aparece como `<nome>`. */
export const fillText = (text: string, values: ReadonlyMap<string, string>): string => showUnknowns(fillUnknowns(text, values));

/** Prefixo do tipo do componente (`edt`, `btn`), seguido do nome de fato. */
const PREFIX = /^(dbedit|dbe|edit|edt|ed|button|btn|bt|cbx|cmb|cb|chk|ck|label|lbl|lb|msk|rb|rg|spn|fn|fs|mm)/i;

const withoutPrefix = (name: string): string => {
  const prefix = PREFIX.exec(name)?.[1].length ?? 0;
  return prefix && /^[A-Z0-9_]/.test(name.slice(prefix)) ? name.slice(prefix) : name;
};
const WORDS: Record<string, string> = {
  cod: 'código', codigo: 'código', qt: 'quantidade', qtd: 'quantidade', qtde: 'quantidade', vl: 'valor', vlr: 'valor', perc: 'percentual',
  prod: 'produto', cli: 'cliente', num: 'número', nr: 'número', dt: 'data', cx: 'caixa', fil: 'filial', cond: 'condição',
  pgto: 'pagamento', desc: 'desconto', tot: 'total', obs: 'observação', forn: 'fornecedor', ped: 'pedido',
  // Palavras que o script escreve sem acento.
  preco: 'preço', parametro: 'parâmetro', numero: 'número', cobranca: 'cobrança', devolucao: 'devolução', liberacao: 'liberação',
  validacao: 'validação', emissao: 'emissão', cartao: 'cartão', credito: 'crédito', debito: 'débito', orcamento: 'orçamento', usuario: 'usuário'
};

/** Nome legível a partir do nome técnico; null quando ele não diz nada, como `DBEdit3`. */
export function suggestFieldName(target: string): string | null {
  if (!/^[A-Za-z_][\w]*$/.test(target)) return null;
  const words = withoutPrefix(target)
    .split(/_+|(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])|(?<=[A-Za-z])(?=\d)/)
    .filter(Boolean)
    .map((word) => WORDS[word.toLowerCase()] ?? word.toLowerCase());
  if (!words.some((word) => /[a-zà-ú]{2}/.test(word))) return null;
  const text = words.join(' ').replace(/\bcódigo barras?\b/, 'código de barras');
  return text[0].toUpperCase() + text.slice(1);
}

/** Formulário, e não um campo dele: não entra na frase. */
export const isScreenTarget = (target: string): boolean => target === '' || /^t?(frm|form|fm)/i.test(target);

export function fieldPiece(target: string, fieldNames: Record<string, string>): StepPiece {
  const name = fieldNames[target.toLowerCase()] || suggestFieldName(target);
  return { field: name ?? target, technical: name && name !== target ? target : null, target };
}

const MODIFIERS: Record<string, string> = { '^': 'Ctrl', '~': 'Alt', '!': 'Shift' };

/** Separa o texto do `Keys` do TestComplete em teclas (`[Enter]`) e no que é digitado. */
export function keySegments(value: string): { key: boolean; text: string }[] {
  const combo = /^([\^~!])(\[[^\]]+\]|[A-Za-z0-9])$/.exec(value);
  if (combo) return [{ key: true, text: `${MODIFIERS[combo[1]]}+${combo[2].replace(/[[\]]/g, '').toUpperCase()}` }];
  if (/^[A-Za-z]$/.test(value)) return [{ key: true, text: value.toUpperCase() }];
  return value
    .split(/(\[[^\]\uE000\uE001]+\])/)
    .filter(Boolean)
    .map((part) => (/^\[[^\]\uE000\uE001]+\]$/.test(part) ? { key: true, text: part.slice(1, -1) } : { key: false, text: part }));
}

const APPEARS = /(\.(exists|visible|visibleonscreen|enabled)\b|\bwait(window|process|child|aliaschild|vclobject)\b)/i;

export function conditionText(conditions: readonly string[]): string | null {
  if (conditions.length === 0) return null;
  if (conditions.every((c) => APPEARS.test(c) && !/^(não|not)\b/i.test(c))) return 'se aparecer';
  return `só se ${conditions.map((c) => showUnknowns(c)).join(' e ')}`;
}

const VERBS = { single: 'Clique em ', double: 'Clique duas vezes em ', right: 'Clique com o botão direito em ' };
const inDialog = (dialog: string): StepPiece[] => ['Na mensagem “', dialog, '”, '];

/** Frase de uma ação. `fromTable`: o valor muda de um item para outro e está na tabela do passo. */
export function describeAction(action: TestCompleteStepAction, { fieldNames, values }: StepTextOptions, fromTable = false): StepLine {
  const line = (pieces: StepPiece[], note = false): StepLine => ({ pieces, condition: conditionText(action.conditions), note });
  const value = (text: string): StepPiece => (fromTable ? 'o valor da tabela' : { value: fillText(text, values) });
  if (action.type === 'message') return line([fillText(action.text, values)], true);
  const field = () => fieldPiece(action.target, fieldNames);
  if (action.type === 'select') return line(['Em ', field(), ', escolha ', value(action.value)]);
  if (action.type === 'check') return line(['Confira na tela: ', field(), ' deve mostrar ', value(action.value)]);
  if (action.type === 'click') {
    if (action.dialog) return line([...inDialog(action.dialog), 'clique em ', { value: action.button ?? 'OK' }]);
    return line([VERBS[action.gesture], field()]);
  }
  const segments = keySegments(action.value);
  const pieces = segments.flatMap((segment, i): StepPiece[] => {
    const verb = segment.key ? 'tecle ' : 'digite ';
    const lead = i === 0 ? verb[0].toUpperCase() + verb.slice(1) : ` e ${verb}`;
    return [lead, segment.key ? { key: segment.text } : value(segment.text)];
  });
  if (action.dialog) {
    const [first, ...rest] = pieces;
    return line([...inDialog(action.dialog), typeof first === 'string' ? first.toLowerCase() : first, ...rest]);
  }
  const typed = segments.some((segment) => !segment.key);
  return line(typed && !isScreenTarget(action.target) ? [...pieces, ' em ', field()] : pieces);
}

/** A frase sem formatação, para os rótulos das colunas e para os testes. */
export const plainText = (pieces: readonly StepPiece[]): string =>
  pieces.map((p) => (typeof p === 'string' ? p : 'key' in p ? p.key : 'value' in p ? p.value : p.field)).join('');
