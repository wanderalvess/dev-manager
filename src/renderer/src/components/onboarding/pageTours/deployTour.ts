import { TourStep } from '../tourSteps';

export const DEPLOY_TOUR_STORAGE_KEY = 'devManager:tour:deploy';

export const DEPLOY_TOUR_STEPS: TourStep[] = [
  {
    target: 'select-deploy-profile',
    title: 'Escolher o perfil',
    desc: 'Cada perfil é uma sequência de etapas de compilação e publicação.'
  },
  {
    target: 'edit-deploy-profile',
    title: 'Editar perfil',
    desc: 'Muda o nome do perfil e cria, ordena ou remove as etapas dele.'
  },
  {
    target: 'profile-menu-options',
    title: 'Mais opções de perfil',
    desc: 'Cria, duplica, exporta ou importa um perfil.'
  },
  {
    target: 'steps-list-panel',
    title: 'Etapas',
    desc: 'Rodam na ordem da lista. Desmarque as que não quer executar com o perfil.'
  },
  {
    target: 'run-single-step',
    title: 'Executar uma etapa',
    desc: 'Roda só esta etapa, mesmo que ela esteja desmarcada.'
  },
  {
    target: 'run-active-profile',
    title: 'Executar perfil',
    desc: 'Roda as etapas marcadas, uma após a outra.'
  },
  {
    target: 'console-dock',
    title: 'Console do Karaf',
    desc: 'O console fica no rodapé de qualquer tela (Ctrl+`). Ele abre sozinho ao executar o deploy e mostra os logs das etapas.'
  }
];
