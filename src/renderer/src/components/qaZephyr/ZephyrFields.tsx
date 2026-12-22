import React from 'react';
import type { ZephyrFieldDef, ZephyrFieldValue } from '../../../../shared/zephyrCases';
import { INPUT, LABEL, TEXTAREA } from './styles';

interface Props {
  fields: readonly ZephyrFieldDef[];
  values: Record<string, ZephyrFieldValue>;
  onChange: (name: string, value: ZephyrFieldValue) => void;
}

const Control: React.FC<{ field: ZephyrFieldDef; value: ZephyrFieldValue | undefined; onChange: (v: ZephyrFieldValue) => void }> = ({ field, value, onChange }) => {
  if (field.type === 'MULTI_CHOICE_SELECT_LIST') {
    const list = Array.isArray(value) ? value : value ? [value] : [];
    return (
      <div className="max-h-32 overflow-y-auto rounded-[10px] border border-input bg-card px-3 py-2 space-y-1" role="group" aria-label={field.name}>
        {field.options.map((o) => (
          <label key={o} className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
            <input type="checkbox" checked={list.includes(o)} onChange={(e) => onChange(e.target.checked ? [...list, o] : list.filter((v) => v !== o))} /> {o}
          </label>
        ))}
      </div>
    );
  }
  const text = Array.isArray(value) ? value.join(', ') : value ?? '';
  if (field.type === 'SINGLE_CHOICE_SELECT_LIST') {
    return (
      <select className={INPUT} aria-label={field.name} value={text} onChange={(e) => onChange(e.target.value)}>
        <option value="">Escolha…</option>
        {field.options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  }
  if (field.type === 'MULTI_LINE_TEXT') return <textarea className={TEXTAREA} rows={2} aria-label={field.name} value={text} onChange={(e) => onChange(e.target.value)} />;
  return <input className={INPUT} aria-label={field.name} value={text} onChange={(e) => onChange(e.target.value)} />;
};

/** Campos personalizados do projeto. Os obrigatórios vêm primeiro; os opcionais ficam recolhidos. */
export const ZephyrFields: React.FC<Props> = ({ fields, values, onChange }) => {
  const grid = (list: ZephyrFieldDef[]) => (
    <div className="grid grid-cols-2 gap-3">
      {list.map((f) => (
        <div key={f.name} className="space-y-1">
          <div className={LABEL}>{f.name}{f.required ? ' (obrigatório)' : ''}</div>
          <Control field={f} value={values[f.name]} onChange={(v) => onChange(f.name, v)} />
        </div>
      ))}
    </div>
  );
  const optional = fields.filter((f) => !f.required);
  return (
    <>
      {grid(fields.filter((f) => f.required))}
      {optional.length > 0 && (
        <details>
          <summary className="text-xs text-muted-foreground cursor-pointer">Campos opcionais ({optional.length})</summary>
          <div className="pt-2">{grid(optional)}</div>
        </details>
      )}
    </>
  );
};
