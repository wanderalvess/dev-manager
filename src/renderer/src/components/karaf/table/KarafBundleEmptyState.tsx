import React from 'react';
import { RotateCw, Terminal, Package } from 'lucide-react';
import type { KarafBundleTableViewKind } from '../../../utils/karafBundleTableView';
import { EmptyState, LoadState, UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';

interface KarafBundleEmptyStateProps {
  kind: Extract<KarafBundleTableViewKind, 'loading' | 'offline' | 'starting' | 'empty'>;
  /** Há bundles, mas nenhum passa nos filtros. */
  hasBundles: boolean;
  onStartKaraf: () => void;
  onFetchBundles: () => void;
}

export const KarafBundleEmptyState: React.FC<KarafBundleEmptyStateProps> = ({
  kind,
  hasBundles,
  onStartKaraf,
  onFetchBundles
}) => {
  if (kind === 'loading') return <LoadState loading loadingLabel="Lendo os bundles do Karaf…" className="h-64" />;

  if (kind === 'starting') {
    return <LoadState loading loadingLabel="Aguardando o Karaf iniciar. A lista aparece assim que ele responder." className="h-64" />;
  }

  if (kind === 'offline') {
    return (
      <EmptyState
        icon={Terminal}
        title="O Karaf está parado"
        description="Inicie o Karaf para ver os bundles."
        className="h-96"
        action={
          <>
            <button type="button" onClick={onFetchBundles} className={UI_BUTTON_CLASS}>
              <RotateCw className="w-3.5 h-3.5" />
              Tentar de novo
            </button>
            <button type="button" onClick={onStartKaraf} className={UI_PRIMARY_BUTTON_CLASS}>
              Iniciar Karaf
            </button>
          </>
        }
      />
    );
  }

  return (
    <EmptyState
      icon={Package}
      title={hasBundles ? 'Nenhum bundle com estes filtros' : 'O Karaf não listou nenhum bundle'}
      className="h-64"
    />
  );
};
