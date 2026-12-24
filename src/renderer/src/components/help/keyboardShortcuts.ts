import { APP_PAGES } from '../../utils/appPages';

export interface HelpShortcut {
  key: string;
  desc: string;
  category: string;
}

const spaced = (shortcut: string): string => shortcut.split('+').join(' + ');

/** Atalhos da Ajuda. Os das telas saem de `appPages`; os outros, daqui. */
export function getKeyboardShortcuts(debugPort: number): HelpShortcut[] {
  return [
    { key: 'Alt + I', desc: 'Abrir a tela de início', category: 'Navegação' },
    ...APP_PAGES.filter((page) => page.shortcut).map((page) => ({
      key: spaced(page.shortcut!),
      desc: `Abrir ${page.label}`,
      category: 'Navegação'
    })),
    { key: 'Ctrl + K', desc: 'Buscar telas, rotinas, repositórios e ações', category: 'Navegação' },
    { key: 'Alt + ← / →', desc: 'Versão anterior ou seguinte em Novidades', category: 'Navegação' },
    { key: 'Ctrl + `', desc: 'Abrir ou fechar o Terminal & Console', category: 'Terminal' },
    { key: 'Enter', desc: 'Enviar o comando na aba ativa', category: 'Terminal' },
    { key: 'Ctrl + L', desc: 'Limpar a saída da aba ativa (ou digite clear / cls)', category: 'Terminal' },
    { key: 'Ctrl + C / Esc', desc: 'Interromper o comando em execução', category: 'Terminal' },
    { key: 'Ctrl + Enter', desc: 'Enviar a requisição no API Studio ou executar o SQL', category: 'Edição' },
    { key: 'Shift + F9', desc: `Iniciar o debug remoto no IntelliJ (porta :${debugPort})`, category: 'Na IDE' }
  ];
}
