import React, { useState } from 'react';
import type { DivergentField, FailureCauses } from '../../../../../shared/testCompleteAnalysis';
import type { FailureFilter } from '../../../utils/testCompleteView';
import { divergenceText, formatPercent, plural } from '../../../../../shared/testCompleteText';
import { BUTTON_CLASS, LONG_TEXT_CLASS, Section, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';

type Select = (filter: Omit<FailureFilter, 'text'>) => void;
const FIRST_ROWS = 6;

export const FieldChips: React.FC<{ fields: string[] }> = ({ fields }) => (
  <span className="inline-flex flex-wrap gap-1">
    {fields.map((field) => (
      <span key={field} className="font-mono text-2xs rounded border border-border bg-muted px-1.5 py-0.5 text-foreground break-all">{field}</span>
    ))}
  </span>
);

/** Lista que começa com as linhas mais importantes; o resto abre no lugar. */
function useExpandable<T>(items: readonly T[]) {
  const [open, setOpen] = useState(false);
  const button = items.length > FIRST_ROWS && (
    <button type="button" onClick={() => setOpen(!open)} className={`${BUTTON_CLASS} mt-3`}>
      {open ? 'Mostrar menos' : `Mostrar todas as ${items.length} linhas`}
    </button>
  );
  return { shown: open ? items : items.slice(0, FIRST_ROWS), button };
}

const FieldRow: React.FC<{ entry: DivergentField; max: number; onSelect: Select }> = ({ entry, max, onSelect }) => (
  <li>
    <button
      type="button"
      onClick={() => onSelect({ label: `Campo ${entry.field}`, field: entry.field })}
      title="Ver os cenários que divergem neste campo"
      className="w-full text-left px-2 py-1.5 rounded text-xs hover:bg-muted transition-colors cursor-pointer"
    >
      <span className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_6.5rem] items-center gap-3">
        <span className="font-mono text-foreground break-all">{entry.field}</span>
        <span className="h-3 block">
          <span className="block h-full rounded-r-[4px] bg-danger" style={{ width: `${(entry.scenarios / max) * 100}%` }} />
        </span>
        <span className="text-foreground tabular-nums">{plural(entry.scenarios, 'cenário', 'cenários')}</span>
      </span>
      <span className="block text-muted-foreground mt-0.5 break-words">
        {entry.examples.slice(0, 2).map(divergenceText).join(' · ')}
      </span>
    </button>
  </li>
);

export const DivergentFieldsPanel: React.FC<{ causes: FailureCauses; onSelect: Select }> = ({ causes, onSelect }) => {
  const { shown, button } = useExpandable(causes.fields);
  return (
    <Section
      title="Campos com valor divergente"
      hint={`${causes.reachedValidation} de ${plural(causes.failures, 'falha chegou', 'falhas chegaram')} à validação e ${causes.reachedValidation === 1 ? 'achou' : 'acharam'} no banco um valor diferente do esperado. Um cenário pode aparecer em mais de um campo.`}
    >
      {shown.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhuma falha de valor nesta execução.</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground mb-1 px-2">Exemplos no formato esperado → gravado.</p>
          <ul>{shown.map((entry) => <FieldRow key={entry.field} entry={entry} max={causes.fields[0].scenarios} onSelect={onSelect} />)}</ul>
          {button}
        </>
      )}
    </Section>
  );
};

export const OtherErrorsPanel: React.FC<{ causes: FailureCauses }> = ({ causes }) => {
  const { shown, button } = useExpandable(causes.otherErrors);
  if (shown.length === 0) return null;
  return (
    <Section title="Outros erros (tela, objeto, script)" hint="Números trocados por #, para juntar o mesmo erro em objetos diferentes.">
      <table className={TABLE_CLASS}>
        <thead>
          <tr><th scope="col" className={TH_CLASS}>Mensagem</th><th scope="col" className={`${TH_CLASS} text-right`}>Cenários</th></tr>
        </thead>
        <tbody>
          {shown.map((error) => (
            <tr key={error.message}>
              <td className={`${TD_CLASS} text-foreground ${LONG_TEXT_CLASS}`}>{error.message || '(sem mensagem)'}</td>
              <td className={`${TD_CLASS} text-right tabular-nums`}>{error.scenarios}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {button}
    </Section>
  );
};

export const CombinationsPanel: React.FC<{ causes: FailureCauses; onSelect: Select }> = ({ causes, onSelect }) => {
  const { shown, button } = useExpandable(causes.combinations);
  return (
    <Section title="Combinações de campos por cenário" hint="Quantos cenários falham só por aquele conjunto de campos. Resolver as primeiras linhas libera mais cenários.">
      <table className={TABLE_CLASS}>
        <thead>
          <tr>
            <th scope="col" className={TH_CLASS}>Campos divergentes</th>
            <th scope="col" className={`${TH_CLASS} text-right`}>Cenários</th>
            <th scope="col" className={`${TH_CLASS} text-right`}>Acumulado</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => (
            <tr key={row.fields.join('|')}>
              <td className={TD_CLASS}>
                <button
                  type="button"
                  onClick={() => onSelect({ label: row.fields.length ? `Só ${row.fields.join(', ')}` : 'Pararam antes da validação', exactFields: row.fields })}
                  title="Ver estes cenários na lista de falhas"
                  className="text-left cursor-pointer hover:underline"
                >
                  {row.fields.length ? <FieldChips fields={row.fields} /> : 'Sem divergência de valor'}
                </button>
              </td>
              <td className={`${TD_CLASS} text-right tabular-nums text-foreground`}>{row.scenarios}</td>
              <td className={`${TD_CLASS} text-right tabular-nums`}>{formatPercent(row.accumulated, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {button}
    </Section>
  );
};
