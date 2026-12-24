import type { AppPageId } from './appPages';

export interface HelpOverviewStep {
  /** Tela do passo; o nome e o texto do botão vêm de `appPages`. */
  navTarget: AppPageId;
  title: string;
  description: string;
}

/** Caminho comum de um dia de desenvolvimento, na ordem em que costuma acontecer. */
export const HELP_OVERVIEW_STEPS: HelpOverviewStep[] = [
  {
    navTarget: 'env',
    title: 'Preparar o ambiente',
    description: 'Encerra processos travados, libera portas, abre a IDE e sobe o Karaf em modo Debug.'
  },
  {
    navTarget: 'deploy',
    title: 'Compilar e publicar',
    description: 'Compila com o Maven e publica no Karaf ou no Docker, etapa por etapa.'
  },
  {
    navTarget: 'git',
    title: 'Enviar o código',
    description: 'Atualiza a branch, faz o commit e abre o Pull Request no Azure DevOps.'
  },
  {
    navTarget: 'routines',
    title: 'Abrir e atualizar rotinas',
    description: 'Executáveis pela CCW ou pelo Azure, objetos de banco da 814 e serviços da 801.'
  },
  {
    navTarget: 'database',
    title: 'Conferir os dados',
    description: 'Consultas no Oracle, no Postgres e no MySQL, com as conexões salvas.'
  }
];
