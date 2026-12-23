import type { ChainLink, Expression } from './scriptAst';

export interface ScreenTarget {
  /** Campo, botão ou tela. Vazio quando a ação vai para o programa inteiro. */
  target: string;
  /** Título da mensagem do Windows em que a ação acontece. */
  dialog: string | null;
  button: string | null;
}

/** Métodos do TestComplete que agem na tela. */
export const SCREEN_ACTIONS = new Set([
  'keys', 'settext', 'click', 'clickr', 'clickbutton', 'dblclick', 'clickitem', 'selectitem', 'clickitemxy', 'clickcell',
  'dblclickcell', 'check', 'clickchecked'
]);

/** Funções que localizam um objeto: o nome dele está nos argumentos. */
const FINDERS = new Set([
  'vclobject', 'window', 'winformsobject', 'child', 'findchild', 'wpfobject', 'dialog', 'process', 'page', 'panel', 'textobject',
  'object', 'uiaobject', 'msaaobject'
]);
/** O próprio programa, e não uma parte da tela dele. */
const PROGRAM = /^(sys|aliases|process|pcsis.*|pcinf.*)$/i;
const MESSAGE_WINDOW = '#32770';

function windowButton(caption: string, position: Expression | undefined): string {
  if (caption && caption !== '*') return caption.replace(/&/g, '');
  const index = position?.type === 'number' ? position.value : null;
  if (index === 1) return 'Sim/OK (1º botão)';
  if (index === 2) return 'Não (2º botão)';
  return index ? `${index}º botão` : 'Sim/OK';
}

/** Descreve o objeto de `Aliases.Programa.Tela.Campo`. `evaluate` devolve o texto do argumento, ou null se não for texto. */
export function describeScreenTarget(links: readonly ChainLink[], evaluate: (expression: Expression) => string | null): ScreenTarget {
  let target = '';
  let dialog: string | null = null;
  let button: string | null = null;
  for (const link of links) {
    if (PROGRAM.test(link.name)) continue;
    const name = link.name.toLowerCase();
    if (!FINDERS.has(name)) {
      if (link.name) target = link.name;
      continue;
    }
    const args = link.args ?? [];
    const texts = args.map((arg) => (arg.type === 'text' ? arg.value : evaluate(arg))).filter((text): text is string => text !== null);
    if (texts.length === 0) continue;
    if (name !== 'window') {
      target = texts[0];
      continue;
    }
    const [windowClass, caption = ''] = texts;
    if (windowClass === MESSAGE_WINDOW) dialog = caption || 'mensagem';
    else if (windowClass.toLowerCase() === 'button') {
      button = windowButton(caption, args[2]);
      target = `botão ${button}`;
    } else target = caption && caption !== '*' ? caption : windowClass;
  }
  return { target, dialog, button };
}
