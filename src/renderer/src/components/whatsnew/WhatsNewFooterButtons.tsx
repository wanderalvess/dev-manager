import React from 'react';
import { History, Layers } from 'lucide-react';
import type { ChangelogVersion } from '../../utils/changelogUtils';

interface WhatsNewFooterButtonsProps {
  parsedVersions: ChangelogVersion[];
  isAllVersions: boolean;
  isLatestVersion: boolean;
  onSelectVersion: (version: string) => void;
}

/** Botões contextuais no rodapé à esquerda de "Concluir Leitura". */
export const WhatsNewFooterButtons: React.FC<WhatsNewFooterButtonsProps> = ({
  parsedVersions,
  isAllVersions,
  isLatestVersion,
  onSelectVersion
}) => (
  <div className="flex items-center gap-2">
    {isLatestVersion && parsedVersions.length > 1 && (
      <button
        type="button"
        onClick={() => {
          // Se estiver na mais recente, vai para a versão anterior ou abre histórico
          if (parsedVersions[1]) {
            onSelectVersion(parsedVersions[1].version);
          } else {
            onSelectVersion('all');
          }
        }}
        className="px-3 py-1.5 bg-card hover:bg-muted border border-border/80 text-foreground rounded-xl font-bold transition cursor-pointer flex items-center gap-1.5 text-xs shadow-2xs"
        title="Ver o que mudou nas versões anteriores"
      >
        <History className="w-3.5 h-3.5 text-primary" />
        <span>Ver Versões Anteriores</span>
      </button>
    )}

    {/* Voltar para a mais recente fica só no aviso do topo (WhatsNewBanner). */}
    {!isLatestVersion && !isAllVersions && (
      <button
        type="button"
        onClick={() => onSelectVersion('all')}
        className="px-3 py-1.5 bg-card hover:bg-muted border border-border/80 text-muted-foreground hover:text-foreground rounded-xl font-semibold transition cursor-pointer flex items-center gap-1.5 text-xs"
        title="Rolar por todo o changelog" aria-label="Histórico completo"
      >
        <Layers className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Histórico Completo</span>
      </button>
    )}
  </div>
);
