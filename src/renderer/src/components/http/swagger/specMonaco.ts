import { monaco } from '../../database/sqleditor/monacoEntry';
import '@monaco/languages/definitions/yaml/register.js';

export const SPEC_JSON_LANGUAGE = 'spec-json';

let configured = false;

/**
 * O app não carrega o serviço de linguagem JSON do Monaco (worker próprio, peso). Um colorizador pequeno basta:
 * quem valida o documento é o `specValidate`.
 */
export function setupSpecLanguages(): void {
  if (configured) return;
  configured = true;
  monaco.languages.register({ id: SPEC_JSON_LANGUAGE });
  monaco.languages.setMonarchTokensProvider(SPEC_JSON_LANGUAGE, {
    tokenizer: {
      root: [
        [/"(?:[^"\\]|\\.)*"(?=\s*:)/, 'type'],
        [/"(?:[^"\\]|\\.)*"/, 'string'],
        [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, 'number'],
        [/\b(?:true|false|null)\b/, 'keyword'],
        [/[{}[\]]/, '@brackets'],
        [/[,:]/, 'delimiter']
      ]
    }
  });
  monaco.languages.setLanguageConfiguration(SPEC_JSON_LANGUAGE, {
    brackets: [
      ['{', '}'],
      ['[', ']']
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '"', close: '"' }
    ]
  });
}

export { monaco };
