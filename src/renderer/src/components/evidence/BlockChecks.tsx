import React from 'react';
import { EVIDENCE_CHECKS_HELP, type EvidenceBlock, type EvidenceBlockKind } from '../../../../shared/evidenceTypes';
import { MONO } from './stepBlocksShared';

/** Selo com o resultado das regras de aprovação da prova. */
export const VerdictBadge: React.FC<{ verdict: EvidenceBlock['verdict'] }> = ({ verdict }) =>
  verdict ? (
    <div className={`rounded-[8px] p-2 text-xs space-y-0.5 ${verdict.passed ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
      <p className="font-semibold">{verdict.passed ? 'Regras aprovadas' : 'Regras reprovadas'}</p>
      {verdict.results.map((r, i) => (
        <p key={i} className="font-mono">
          {r.ok ? '✓' : '✗'} {r.rule} <span className="opacity-70">({r.detail})</span>
        </p>
      ))}
    </div>
  ) : null;

const RULE_PRESETS: { label: string; rule: string; kinds: EvidenceBlockKind[]; title: string }[] = [
  { label: 'Status 200', rule: 'status 200', kinds: ['api'], title: 'Aprova se a API respondeu exatamente 200' },
  { label: 'Status 2xx', rule: 'status 2xx', kinds: ['api'], title: 'Aprova se a API respondeu qualquer sucesso (200 a 299)' },
  { label: 'Contém texto…', rule: 'contem ', kinds: ['api', 'sql'], title: 'Aprova se a resposta tem o texto. Escreva o texto depois de "contem" (ex.: contem idCargaInicial), sem aspas' },
  { label: 'Não contém erro', rule: 'nao contem erro', kinds: ['api', 'sql'], title: 'Aprova se a palavra "erro" não aparece na resposta' },
  { label: 'Linhas ≥ 1', rule: 'linhas >= 1', kinds: ['sql'], title: 'Aprova se a consulta devolveu pelo menos uma linha' },
  { label: 'Tempo < 500 ms', rule: 'tempo < 500', kinds: ['api', 'sql'], title: 'Aprova se respondeu em menos de 500 ms' },
  { label: 'JSON campo = valor…', rule: 'json data.status = OK', kinds: ['api'], title: 'Aprova se o campo do JSON tem o valor. Ajuste o caminho e o valor' }
];

/** Regras de aprovação com explicação e atalhos: cada atalho acrescenta uma regra pronta, uma por linha. */
export const ChecksField: React.FC<{ kind: EvidenceBlockKind; value: string; onChange: (v: string) => void; onCommit?: (v: string) => void; rows?: number }> = ({
  kind,
  value,
  onChange,
  onCommit,
  rows = 2
}) => {
  const add = (rule: string) => {
    const next = value.trim() ? `${value.replace(/\s+$/, '')}\n${rule}` : rule;
    onChange(next);
    onCommit?.(next);
  };
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-medium text-muted-foreground">Aprovar automaticamente (opcional)</div>
      <p className="text-2xs text-muted-foreground">
        Escreva o que a resposta precisa ter, uma regra por linha. Todas devem passar: se alguma falhar, o passo fica Reprovado; se todas passarem, Aprovado. Sem regras, você decide o resultado.
      </p>
      <div className="flex flex-wrap gap-1">
        {RULE_PRESETS.filter((p) => p.kinds.includes(kind)).map((p) => (
          <button key={p.rule} type="button" title={p.title} className="h-6 px-2 rounded-full border border-border bg-card hover:bg-muted text-2xs text-foreground cursor-pointer" onClick={() => add(p.rule)}>
            + {p.label}
          </button>
        ))}
      </div>
      <textarea
        className={MONO}
        rows={rows}
        title={EVIDENCE_CHECKS_HELP}
        placeholder={'status 200\ncontem idCargaInicial\nlinhas >= 1'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={(e) => onCommit?.(e.target.value)}
      />
    </div>
  );
};

/** Tabela esperada da prova de SQL: colada do Excel, é comparada coluna a coluna com o resultado. */
export const ExpectedField: React.FC<{ value: string; onChange: (v: string) => void; onCommit?: (v: string) => void }> = ({ value, onChange, onCommit }) => (
  <div className="space-y-1.5">
    <div className="text-xs font-medium text-muted-foreground">Resultado esperado (opcional)</div>
    <p className="text-2xs text-muted-foreground">
      Copie do Excel o cabeçalho e as linhas e cole aqui. O Hub confere só as colunas coladas, na ordem das linhas (use ORDER BY na consulta), e mostra no relatório o que ficou diferente.
    </p>
    <textarea
      className={`${MONO} whitespace-pre overflow-x-auto`}
      rows={3}
      spellCheck={false}
      aria-label="Resultado esperado"
      placeholder={'PREST\tVALOR\tCODCOB\n1\t597,94\tD'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={(e) => onCommit?.(e.target.value)}
    />
  </div>
);
