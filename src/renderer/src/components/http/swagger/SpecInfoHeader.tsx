import React from 'react';
import type { SpecModel } from '../../../utils/swagger/specTypes';

const CHIP = 'rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground';

const httpUrl = (value?: string): string | undefined => {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  return /^[\w-]+(\.[\w-]+)+(\/|$)/.test(value) ? `https://${value}` : undefined;
};

/** Link só para http(s): o documento vem de fora e não pode injetar `javascript:`. */
const ExternalLink: React.FC<{ url?: string; children: React.ReactNode }> = ({ url, children }) => {
  const href = httpUrl(url);
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className="text-primary hover:underline">
      {children}
    </a>
  ) : (
    <span>{children}</span>
  );
};

export const SpecInfoHeader: React.FC<{ model: SpecModel }> = ({ model }) => (
  <header className="space-y-1">
    <div className="flex flex-wrap items-baseline gap-2">
      <h2 className="text-lg font-bold text-foreground tracking-tight">{model.title}</h2>
      {model.version && <span className={CHIP}>{model.version}</span>}
      <span className={CHIP}>{model.versionLabel}</span>
    </div>
    {model.basePath && <p className="font-mono text-xs text-muted-foreground">Base: {model.basePath}</p>}
    {model.description && <p className="max-w-prose whitespace-pre-line text-xs text-muted-foreground">{model.description}</p>}
    <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
      {model.contact.name && <ExternalLink url={model.contact.url}>{model.contact.name}</ExternalLink>}
      {model.contact.email && <span>{model.contact.email}</span>}
      {model.license.name && <ExternalLink url={model.license.url}>{model.license.name}</ExternalLink>}
    </p>
  </header>
);
