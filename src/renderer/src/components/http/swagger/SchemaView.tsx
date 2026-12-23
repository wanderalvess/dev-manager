import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { dereference, exampleFromSchema, schemaProperties, schemaTypeLabel } from '../../../utils/swagger/specSchema';
import type { SpecObject } from '../../../utils/swagger/specTypes';

interface SchemaViewProps {
  document: SpecObject;
  schema: SpecObject;
}

const PropertyRow: React.FC<SchemaViewProps & { name: string; required: boolean }> = ({ document, schema, name, required }) => {
  const [open, setOpen] = useState(false);
  const target = dereference(document, schema.type === 'array' ? schema.items : schema);
  const expandable = schemaProperties(document, target).length > 0;
  const description = schema.description || dereference(document, schema).description;
  return (
    <li className="py-1.5 border-b border-border/60 last:border-0">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          disabled={!expandable}
          aria-expanded={expandable ? open : undefined}
          className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-foreground cursor-pointer disabled:cursor-default"
        >
          {expandable && (open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />)}
          {name}
        </button>
        {required && <span className="text-xs text-danger">obrigatório</span>}
        <span className="font-mono text-xs text-info">{schemaTypeLabel(document, schema)}</span>
        {description && <span className="text-xs text-muted-foreground">{String(description)}</span>}
      </div>
      {open && expandable && (
        <div className="mt-1 ml-4 pl-3 border-l border-border">
          <SchemaProperties document={document} schema={target} />
        </div>
      )}
    </li>
  );
};

export const SchemaProperties: React.FC<SchemaViewProps> = ({ document, schema }) => {
  const properties = schemaProperties(document, schema);
  if (!properties.length) {
    return <p className="text-xs font-mono text-muted-foreground">{schemaTypeLabel(document, schema)}</p>;
  }
  return (
    <ul>
      {properties.map((property) => (
        <PropertyRow key={property.name} document={document} {...property} />
      ))}
    </ul>
  );
};

/** Alterna entre o exemplo de valor e a descrição dos campos, como no Swagger UI. */
export const SchemaView: React.FC<SchemaViewProps & { example?: unknown }> = ({ document, schema, example }) => {
  const [tab, setTab] = useState<'example' | 'schema'>('example');
  const value = example ?? exampleFromSchema(document, schema);
  const array = schema.type === 'array';
  const tabClass = (active: boolean) =>
    `px-2 py-1 text-xs rounded transition-colors cursor-pointer ${active ? 'bg-muted text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'}`;
  return (
    <div className="mt-2">
      <div className="flex items-center gap-1 mb-1.5">
        <button type="button" className={tabClass(tab === 'example')} onClick={() => setTab('example')}>
          Exemplo
        </button>
        <button type="button" className={tabClass(tab === 'schema')} onClick={() => setTab('schema')}>
          Schema
        </button>
        <span className="ml-auto font-mono text-xs text-muted-foreground">{schemaTypeLabel(document, schema)}</span>
      </div>
      {tab === 'example' ? (
        <pre className="max-h-72 overflow-auto rounded-md border border-border bg-muted/40 p-2 font-mono text-xs text-foreground">
          {typeof value === 'string' ? value : JSON.stringify(value, null, 2)}
        </pre>
      ) : (
        <div className="max-h-96 overflow-auto rounded-md border border-border px-2">
          <SchemaProperties document={document} schema={array ? schema.items || {} : schema} />
        </div>
      )}
    </div>
  );
};
