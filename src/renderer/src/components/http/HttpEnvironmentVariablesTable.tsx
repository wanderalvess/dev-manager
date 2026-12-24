import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, Unlock, Plus, Trash2 } from 'lucide-react';
import { HttpEnvironmentVariable } from '../../../../shared/types';
import { isSecretVariableName } from '../../utils/httpVariablePreview';

interface HttpEnvironmentVariablesTableProps {
  variables: HttpEnvironmentVariable[];
  onChange: (variables: HttpEnvironmentVariable[]) => void;
  /** Variável cujo campo de valor recebe o foco ao abrir (vinda do clique numa variável sem valor). */
  focusKey?: string;
}

const CELL_INPUT =
  'w-full h-8 px-2 bg-transparent border border-transparent rounded-md font-mono text-[13px] text-foreground placeholder:text-muted-foreground/60 hover:border-border focus:border-input focus:bg-background focus:outline-none focus:ring-2 focus:ring-ring';
const ICON_BUTTON = 'p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors';

function newId(): string {
  return Math.random().toString(36).substring(2, 9);
}

export const HttpEnvironmentVariablesTable: React.FC<HttpEnvironmentVariablesTableProps> = ({
  variables,
  onChange,
  focusKey
}) => {
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const keyRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const valueRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // A variável pedida pode ser criada pelo modal logo depois da montagem: o foco espera ela existir.
  const focusTargetId = focusKey ? variables.find((v) => v.key === focusKey)?.id : undefined;
  useEffect(() => {
    if (focusTargetId) valueRefs.current[focusTargetId]?.focus();
  }, [focusTargetId]);

  useEffect(() => {
    if (!pendingFocusId) return;
    keyRefs.current[pendingFocusId]?.focus();
    setPendingFocusId(null);
  }, [pendingFocusId, variables]);

  const update = (id: string, patch: Partial<HttpEnvironmentVariable>) => {
    onChange(variables.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  };

  const handleKeyBlur = (v: HttpEnvironmentVariable) => {
    // Nome com cara de segredo (SENHA, TOKEN...) já nasce mascarado, mas só enquanto o valor ainda está vazio.
    if (v.isSecret === undefined && !v.value && isSecretVariableName(v.key)) update(v.id, { isSecret: true });
  };

  const handleAdd = () => {
    const id = newId();
    onChange([...variables, { id, key: '', value: '', enabled: true }]);
    setPendingFocusId(id);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 border border-border rounded-lg overflow-hidden">
      <div className="grid grid-cols-[32px_minmax(0,2fr)_minmax(0,3fr)_96px] items-center gap-1 px-2 h-8 bg-muted/50 border-b border-border text-xs font-medium text-muted-foreground">
        <span />
        <span className="px-2">Variável</span>
        <span className="px-2">Valor</span>
        <span />
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-border/60">
        {variables.length === 0 && (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
            Este ambiente ainda não tem variáveis. Adicione <code className="font-mono text-foreground">host</code> e{' '}
            <code className="font-mono text-foreground">port</code> para começar.
          </p>
        )}

        {variables.map((v) => {
          const isHidden = v.isSecret && !revealed[v.id];
          return (
            <div
              key={v.id}
              className={`grid grid-cols-[32px_minmax(0,2fr)_minmax(0,3fr)_96px] items-center gap-1 px-2 py-1 ${
                v.enabled ? '' : 'opacity-50'
              }`}
            >
              <input
                type="checkbox"
                checked={v.enabled}
                onChange={(e) => update(v.id, { enabled: e.target.checked })}
                className="w-4 h-4 mx-auto accent-primary cursor-pointer"
                title={v.enabled ? 'Desativar variável' : 'Ativar variável'}
                aria-label={`Ativar ${v.key || 'variável'}`}
              />
              <input
                ref={(el) => {
                  keyRefs.current[v.id] = el;
                }}
                type="text"
                value={v.key}
                onChange={(e) => update(v.id, { key: e.target.value })}
                onBlur={() => handleKeyBlur(v)}
                placeholder="nome (ex.: host)"
                spellCheck={false}
                aria-label="Nome da variável"
                className={CELL_INPUT}
              />
              <input
                ref={(el) => {
                  valueRefs.current[v.id] = el;
                }}
                type={isHidden ? 'password' : 'text'}
                value={v.value}
                onChange={(e) => update(v.id, { value: e.target.value })}
                placeholder="valor"
                spellCheck={false}
                autoComplete="off"
                aria-label={`Valor de ${v.key || 'variável'}`}
                className={CELL_INPUT}
              />
              <div className="flex items-center justify-end">
                {v.isSecret && (
                  <button
                    type="button"
                    onClick={() => setRevealed((prev) => ({ ...prev, [v.id]: !prev[v.id] }))}
                    className={ICON_BUTTON}
                    title={isHidden ? 'Mostrar valor' : 'Ocultar valor'}
                    aria-label={`${isHidden ? 'Mostrar' : 'Ocultar'} o valor de ${v.key || 'variável'}`}
                  >
                    {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => update(v.id, { isSecret: !v.isSecret })}
                  className={ICON_BUTTON}
                  title={v.isSecret ? 'Segredo: o valor fica mascarado. Clique para tratar como texto comum.' : 'Marcar como segredo (mascara o valor)'}
                  aria-label={`Tratar ${v.key || 'variável'} como segredo`}
                  aria-pressed={Boolean(v.isSecret)}
                >
                  {v.isSecret ? <Lock className="w-3.5 h-3.5 text-warning" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => onChange(variables.filter((item) => item.id !== v.id))}
                  className={`${ICON_BUTTON} hover:text-danger`}
                  title="Remover variável"
                  aria-label={`Remover ${v.key || 'variável'}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleAdd}
        className="flex items-center gap-1.5 px-4 h-9 border-t border-border text-[13px] font-medium text-primary hover:bg-muted/50 transition-colors"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Adicionar variável</span>
      </button>
    </div>
  );
};
