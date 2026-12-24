import React from 'react';
import { FileCode2 } from 'lucide-react';
import type { TautSpecSummary } from '../../../../../shared/types';
import { countSpecTests } from '../../../utils/tautPanelUtils';
import { EmptyState } from '../../ui/LoadState';

interface TautSpecsTabProps {
  specs: TautSpecSummary[];
}

export const TautSpecsTab: React.FC<TautSpecsTabProps> = ({ specs }) => (
  <div className="rounded-xl bg-card border border-border p-4 space-y-3">
    {specs.length === 0 ? (
      <EmptyState icon={FileCode2} title="Nenhum arquivo de teste" description="O projeto não tem arquivos .cy.ts em cypress/e2e." />
    ) : (
      <p className="text-xs text-muted-foreground">
        {countSpecTests(specs)} testes em {specs.length} arquivos
      </p>
    )}

    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {specs.map((spec) => (
        <div
          key={spec.relativePath}
          className="p-3 rounded-lg bg-muted/30 border border-border/50 hover:border-primary/40 transition space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="px-2 py-0.5 rounded text-2xs font-bold bg-primary/10 text-primary font-mono">
              {spec.module}
            </span>
            <span className="text-xs font-mono font-bold text-foreground">
              {spec.testCount} {spec.testCount === 1 ? 'teste' : 'testes'}
            </span>
          </div>

          <div className="font-mono text-xs font-semibold text-foreground truncate" title={spec.relativePath}>
            {spec.specFile}
          </div>

          <div className="text-2xs text-muted-foreground font-mono truncate">
            {spec.relativePath}
          </div>

          {/* Tags do Spec */}
          {spec.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {spec.tags.map((t) => (
                <span
                  key={t}
                  className="px-1.5 py-0.5 rounded text-2xs font-mono bg-muted text-muted-foreground border border-border/60"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  </div>
);
