import { TourStep } from '../tourSteps';

export const ENV_TOUR_STORAGE_KEY = 'devManager:tour:env';

export const ENV_TOUR_STEPS: TourStep[] = [
  {
    target: 'profile-selector',
    title: 'Escolha o perfil',
    desc: 'Cada perfil é uma lista de etapas: serviços, comandos, IDE e Karaf que você sobe juntos.'
  },
  {
    target: 'profile-toolbar',
    title: 'Menu Perfil',
    desc: 'Crie, duplique, importe, exporte ou exclua perfis.'
  },
  {
    target: 'run-profile-button',
    title: 'Suba o ambiente',
    desc: 'Roda as etapas ativas do perfil, uma após a outra. Ao lado ficam Parar e Reiniciar.'
  },
  {
    target: 'profile-stepper',
    title: 'Acompanhe',
    desc: 'Mostra qual etapa está rodando, quais já estão prontas e quais estão desmarcadas.'
  },
  {
    target: 'step-cards-panel',
    title: 'Etapas do perfil',
    desc: 'Use os botões de cada etapa para rodar só ela, desmarque as que não quer subir e mude a lista em Editar etapas.'
  },
  {
    target: 'ports-monitor',
    title: 'Portas monitoradas',
    desc: 'Mostra quais portas estão em uso e quais estão livres.'
  },
  {
    target: 'console-dock',
    title: 'Console',
    desc: 'O console fica no rodapé de qualquer tela (Ctrl+`): acompanhe os logs e envie comandos ao Karaf.'
  }
];
