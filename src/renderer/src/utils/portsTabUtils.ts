export interface QuickPortPreset {
  port: number;
  label: string;
  /** Nome curto do atalho; `label` é a descrição que vai para a lista. */
  buttonLabel: string;
}

export const QUICK_PORT_PRESETS: QuickPortPreset[] = [
  { port: 8889, label: 'Portal Web Local', buttonLabel: 'Portal web' },
  { port: 8181, label: 'Karaf Web Alternativo', buttonLabel: 'Karaf web' },
  { port: 8101, label: 'Karaf SSH (client.bat)', buttonLabel: 'Karaf SSH' },
  { port: 8080, label: 'Tomcat / Web', buttonLabel: 'Tomcat' },
  { port: 5005, label: 'Java Remote Debug', buttonLabel: 'Debug da JVM' },
  { port: 1521, label: 'Oracle DB Listener', buttonLabel: 'Oracle' },
  { port: 6379, label: 'Redis Cache', buttonLabel: 'Redis' },
  { port: 8085, label: 'Serviço API Local', buttonLabel: 'API local' }
];

/** Caminho digitado (sem a barra inicial exibida no campo) -> valor salvo com "/" ou vazio. */
export function normalizeWebPath(raw: string): string {
  return raw ? `/${raw.replace(/^\//, '')}` : '';
}

/** Valor salvo -> texto do campo, sem a barra inicial (ela é um prefixo visual). */
export function webPathToInput(webPath: string | undefined): string {
  return webPath?.replace(/^\//, '') ?? '';
}
