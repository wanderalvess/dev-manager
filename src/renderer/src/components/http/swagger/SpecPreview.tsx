import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Lock, Unlock } from 'lucide-react';
import { SchemaProperties } from './SchemaView';
import { SpecAuthorizeModal } from './SpecAuthorizeModal';
import { SpecInfoHeader } from './SpecInfoHeader';
import { SpecOperation } from './SpecOperation';
import { splitTemplate } from '../../../utils/httpVariablePreview';
import type { SpecModel } from '../../../utils/swagger/specTypes';

export interface SpecEnvironment {
  variables: Record<string, string>;
  name?: string;
  activeToken?: string;
}

const Collapsible: React.FC<{ title: string; hint?: string; initialOpen: boolean; children: React.ReactNode }> = ({
  title,
  hint,
  initialOpen,
  children
}) => {
  const [open, setOpen] = useState(initialOpen);
  return (
    <section className="space-y-1.5">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 border-b border-border pb-1 text-left cursor-pointer"
      >
        {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {hint && <span className="truncate text-xs text-muted-foreground">{hint}</span>}
      </button>
      {open && <div className="space-y-1.5">{children}</div>}
    </section>
  );
};

export const SpecPreview: React.FC<{ model: SpecModel; environment: SpecEnvironment }> = ({ model, environment }) => {
  const [typedServer, setTypedServer] = useState<string | null>(null);
  const [authValues, setAuthValues] = useState<Record<string, string>>({});
  const [isAuthorizing, setIsAuthorizing] = useState(false);
  const server = typedServer ?? model.servers[0];
  const segments = splitTemplate(server, environment.variables);
  const authorized = model.securitySchemes.some((scheme) => authValues[scheme.key]);
  const context = {
    server,
    schemes: model.securitySchemes,
    authValues,
    environmentVariables: environment.variables,
    environmentName: environment.name,
    activeToken: environment.activeToken
  };

  return (
    <div className="space-y-4 p-4">
      <SpecInfoHeader model={model} />

      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-64 flex-1 text-xs font-semibold text-foreground">
          Servidor
          <input
            list="spec-servers"
            value={server}
            onChange={(e) => setTypedServer(e.target.value)}
            spellCheck={false}
            className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 font-mono text-xs font-normal text-foreground"
          />
          <datalist id="spec-servers">
            {model.servers.map((url) => (
              <option key={url} value={url} />
            ))}
          </datalist>
        </label>
        {model.securitySchemes.length > 0 && (
          <button
            type="button"
            onClick={() => setIsAuthorizing(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-success/50 px-3 py-1.5 text-xs font-semibold text-success cursor-pointer hover:bg-success/10"
          >
            {authorized ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            {authorized ? 'Autorizado' : 'Autorizar'}
          </button>
        )}
      </div>
      {segments.some((segment) => segment.kind !== 'text') && (
        <p className="-mt-2 break-all font-mono text-xs text-muted-foreground">
          Envia para{' '}
          {segments.map((segment, index) => (
            <span key={index} className={segment.kind === 'missing' ? 'text-danger' : 'text-foreground'}>
              {segment.text}
            </span>
          ))}
        </p>
      )}

      {model.tags.map((tag) => (
        <Collapsible key={tag.name} title={tag.name} hint={tag.description} initialOpen>
          {tag.operations.map((operation) => (
            <SpecOperation key={operation.id} document={model.document} operation={operation} context={context} />
          ))}
        </Collapsible>
      ))}
      {!model.tags.length && <p className="text-xs text-muted-foreground">Nenhuma operação em "paths" ainda.</p>}

      {model.models.length > 0 && (
        <Collapsible title="Modelos" initialOpen={false}>
          {model.models.map((item) => (
            <details key={item.name} className="rounded-md border border-border px-2 py-1.5">
              <summary className="cursor-pointer font-mono text-xs font-semibold text-foreground">{item.name}</summary>
              {item.schema.description && <p className="mt-1 text-xs text-muted-foreground">{String(item.schema.description)}</p>}
              <SchemaProperties document={model.document} schema={item.schema} />
            </details>
          ))}
        </Collapsible>
      )}

      {isAuthorizing && (
        <SpecAuthorizeModal
          schemes={model.securitySchemes}
          values={authValues}
          onClose={() => setIsAuthorizing(false)}
          onApply={(values) => {
            setAuthValues(values);
            setIsAuthorizing(false);
          }}
        />
      )}
    </div>
  );
};
