import React from 'react';
import {
  ListTree,
  RotateCw,
  X
} from 'lucide-react';
import { BundleStats, getKarafStatusInfo, KarafContainerStatus } from '../../utils/karafBundleUtils';
import { KarafHeaderActions, type KarafHeaderActionsProps } from './KarafHeaderActions';

interface KarafBundleHeaderProps extends KarafHeaderActionsProps {
  stats: BundleStats;
  onClose: () => void;
}

export const KarafBundleHeader: React.FC<KarafBundleHeaderProps> = ({ stats, onClose, ...actions }) => {
  const karafStatus: KarafContainerStatus = actions.karafStatus;
  const statusInfo = getKarafStatusInfo(karafStatus);

  return (
    <div className="p-4 sm:px-6 border-b border-border shrink-0 space-y-3">
      {/* Linha Superior: Identidade do Modal & Botão de Fechar no Canto Superior Direito */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center space-x-3 min-w-0">
          <div className="p-2 rounded-[10px] bg-muted text-muted-foreground shrink-0">
            <ListTree className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <h3 className="text-lg font-semibold text-foreground tracking-tight">Bundles OSGi</h3>

            {/* Status do Karaf */}
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[13px] font-medium ${statusInfo.badgeClass}`}
              title={statusInfo.description}
            >
              {karafStatus === 'STARTING' ? (
                <RotateCw className="w-3 h-3 animate-spin text-warning" />
              ) : (
                <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dotClass}`} />
              )}
              {statusInfo.label}
            </span>

            {/* Telemetria Compacta de Bundles */}
            <div className="inline-flex items-center divide-x divide-border bg-muted rounded-full text-[13px] text-muted-foreground">
              <span className="px-2 py-0.5 font-semibold text-foreground">
                <strong className="text-foreground">{stats.total}</strong> bundles
              </span>
              <span className="px-2 py-0.5 text-success">
                <strong>{stats.active}</strong> ativos
              </span>
              {stats.resolved > 0 && (
                <span className="px-2 py-0.5 text-warning">
                  <strong>{stats.resolved}</strong> resolvidos
                </span>
              )}
              {stats.installed > 0 && (
                <span className="px-2 py-0.5 text-info">
                  <strong>{stats.installed}</strong> instalados
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Botão de Fechar fixado no canto superior direito do modal */}
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 sm:p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-all cursor-pointer shrink-0 ml-auto border border-transparent hover:border-border/60"
          title="Fechar (Esc)"
          aria-label="Fechar os bundles OSGi"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="pt-2.5 border-t border-border/40">
        <KarafHeaderActions {...actions} />
      </div>
    </div>
  );
};
