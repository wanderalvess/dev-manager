import React from 'react';
import { History, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import type { ChangelogVersion } from '../../utils/changelogUtils';
import { whatsNewVersionBadge } from '../../utils/whatsNewModalUtils';
import { WhatsNewVersionDropdown } from './WhatsNewVersionDropdown';

interface WhatsNewHeaderControlsProps {
  dropdownRef: React.RefObject<HTMLDivElement>;
  filteredVersions: ChangelogVersion[];
  currentAppVersion?: string;
  latestVersion?: string;
  selectedVersion: string;
  isAllVersions: boolean;
  isDropdownOpen: boolean;
  dropdownSearch: string;
  hasOlderVersion: boolean;
  hasNewerVersion: boolean;
  onGoOlder: () => void;
  onGoNewer: () => void;
  onToggleDropdown: () => void;
  onCloseDropdown: () => void;
  onSearchChange: (value: string) => void;
  onSelectVersion: (version: string) => void;
}

export const WhatsNewHeaderControls: React.FC<WhatsNewHeaderControlsProps> = ({
  dropdownRef,
  filteredVersions,
  currentAppVersion,
  latestVersion,
  selectedVersion,
  isAllVersions,
  isDropdownOpen,
  dropdownSearch,
  hasOlderVersion,
  hasNewerVersion,
  onGoOlder,
  onGoNewer,
  onToggleDropdown,
  onCloseDropdown,
  onSearchChange,
  onSelectVersion
}) => (
  <div className="flex items-center gap-1 relative shrink-0" ref={dropdownRef}>
    {/* Botão de versão anterior (mais antiga) */}
    <button
      type="button"
      onClick={onGoOlder}
      disabled={!hasOlderVersion}
      className="p-1 rounded-lg border border-border/80 bg-background hover:bg-muted text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:pointer-events-none transition cursor-pointer"
      title="Ver versão anterior mais antiga (Alt + Seta Esquerda)" aria-label="Ver versão anterior mais antiga (Alt + Seta Esquerda)"
    >
      <ChevronLeft className="w-3.5 h-3.5" />
    </button>

    {/* Gatilho do Dropdown de Versões */}
    <button
      type="button"
      onClick={onToggleDropdown}
      className={`px-2.5 py-0.5 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs ${
        isDropdownOpen
          ? 'bg-primary/15 border-primary text-primary'
          : 'bg-background hover:bg-muted border-border/80 text-foreground'
      }`}
      title="Alternar entre versões lançadas"
    >
      <History className="w-3.5 h-3.5 text-primary" />
      <span className="font-mono">
        {isAllVersions ? 'Todas as Versões' : `v${selectedVersion}`}
      </span>
      {whatsNewVersionBadge(selectedVersion, currentAppVersion, latestVersion) && (
        <span className="px-1.5 py-0.2 rounded-md bg-success/10 text-success text-2xs font-sans font-bold">
          {whatsNewVersionBadge(selectedVersion, currentAppVersion, latestVersion)}
        </span>
      )}
      <ChevronDown
        className={`w-3 h-3 text-muted-foreground transition-transform duration-200 ${
          isDropdownOpen ? 'rotate-180 text-primary' : ''
        }`}
      />
    </button>

    {/* Botão de versão seguinte (mais recente) */}
    <button
      type="button"
      onClick={onGoNewer}
      disabled={!hasNewerVersion}
      className="p-1 rounded-lg border border-border/80 bg-background hover:bg-muted text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:pointer-events-none transition cursor-pointer"
      title="Ver versão seguinte mais recente (Alt + Seta Direita)" aria-label="Ver versão seguinte mais recente (Alt + Seta Direita)"
    >
      <ChevronRight className="w-3.5 h-3.5" />
    </button>

    {isDropdownOpen && (
      <WhatsNewVersionDropdown
        filteredVersions={filteredVersions}
        currentAppVersion={currentAppVersion}
        latestVersion={latestVersion}
        selectedVersion={selectedVersion}
        isAllVersions={isAllVersions}
        dropdownSearch={dropdownSearch}
        onSearchChange={onSearchChange}
        onSelectVersion={onSelectVersion}
        onClose={onCloseDropdown}
      />
    )}
  </div>
);
