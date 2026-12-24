import { Terminal, Server, Activity, Code2, Globe, Flame, Database } from 'lucide-react';
import type { ComponentType } from 'react';
import type { AutomationStepType } from '../../../../shared/types';

/** O nome de cada tipo vem de `STEP_TYPE_LABEL`, o mesmo dos cartões e da lista. */
export interface StepTypeOption {
  type: AutomationStepType;
  desc: string;
  icon: ComponentType<{ className?: string }>;
}

export const STEP_TYPE_OPTIONS: StepTypeOption[] = [
  { type: 'command', desc: 'Roda um comando ou script (.bat, npm, gradlew, docker) numa pasta', icon: Terminal },
  { type: 'kill-port', desc: 'Encerra o processo que estiver usando uma porta', icon: Activity },
  { type: 'service-start', desc: 'Inicia um serviço do Windows', icon: Server },
  { type: 'service-stop', desc: 'Para um serviço do Windows', icon: Server },
  { type: 'kill-process', desc: 'Encerra um .exe que atrapalha', icon: Flame },
  { type: 'ide', desc: 'Abre a IDE configurada (IntelliJ, VSCode, Cursor)', icon: Code2 },
  { type: 'karaf', desc: 'Inicia o Karaf em modo debug', icon: Server },
  { type: 'browser', desc: 'Abre um endereço no navegador padrão', icon: Globe },
  { type: 'db-query', desc: 'Roda um SQL numa conexão salva', icon: Database }
];
