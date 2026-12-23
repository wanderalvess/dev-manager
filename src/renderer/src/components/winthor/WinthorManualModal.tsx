import React, { useEffect, useRef } from 'react';
import { BookOpen } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { InfrDockerGuide } from '../help/guides/InfrDockerGuide';
import { WinthorSetupGuide } from '../help/guides/WinthorSetupGuide';
import { scrollToGuideSection } from '../help/guides/guideScroll';
import type { WinthorEnvKind } from '../../utils/winthorEnvChoice';

export interface WinthorManual {
  kind: WinthorEnvKind;
  /** Seção em que o guia abre; sem ela, o começo */
  section?: string;
}

const PREFIX: Record<WinthorEnvKind, string> = { local: 'setup-guia', docker: 'infr-guia' };

/** O guia do ambiente numa janela por cima da tela: a pessoa lê o passo e volta para onde estava. */
export const WinthorManualModal: React.FC<{ manual: WinthorManual | null; onClose: () => void }> = ({ manual, onClose }) => {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (manual?.section) scrollToGuideSection(body.current, `${PREFIX[manual.kind]}-${manual.section}`, 'auto');
  }, [manual]);
  if (!manual) return null;
  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      icon={<BookOpen className="w-4 h-4" />}
      title={manual.kind === 'local' ? 'Guia: ambiente local (Windows)' : 'Guia: ambiente Docker'}
      description="Este guia também está na Central de Ajuda → Guias passo a passo."
      zIndexClass="z-[70]"
    >
      <div ref={body}>{manual.kind === 'local' ? <WinthorSetupGuide /> : <InfrDockerGuide openLink={(url) => void window.electronAPI?.openExternal?.(url)} />}</div>
    </Modal>
  );
};
