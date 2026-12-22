import React, { useMemo, useState } from 'react';
import { DownloadCloud, ListPlus } from 'lucide-react';
import { CASE_STEPS_MAX, parseCaseSteps, type EvidenceCaseStep, type ZephyrCaseImport } from '../../../../shared/evidenceCaseSteps';
import { Modal } from '../ui/Modal';

const BTN =
  'h-10 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-sm font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const BTN_PRIMARY =
  'h-10 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

/** Cria os passos de um caso de teste (como no Zephyr) colando o roteiro: passo, dados de teste e resultado esperado. */
export const CaseStepsModal: React.FC<{
  busy: boolean;
  onClose: () => void;
  /** fromCase: caso do Zephyr de onde vieram os passos (objetivo e pré-condição), quando o texto não foi alterado. */
  onCreate: (steps: EvidenceCaseStep[], fromCase?: ZephyrCaseImport) => Promise<boolean>;
  /** Busca o caso no Zephyr pela chave (credencial compartilhada). Sem ela, o botão não aparece. */
  onFetchZephyr?: (key: string) => Promise<ZephyrCaseImport>;
}> = ({ busy, onClose, onCreate, onFetchZephyr }) => {
  const [text, setText] = useState('');
  const [caseKey, setCaseKey] = useState('');
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetchedName, setFetchedName] = useState<string | null>(null);
  // Caso buscado e o texto gerado dele: enquanto o QA não mexer no texto, cria os passos originais
  // (com o índice do Zephyr e as quebras de linha), não a releitura do texto.
  const [fetched, setFetched] = useState<{ text: string; result: ZephyrCaseImport } | null>(null);
  const fromCase = fetched && fetched.text === text ? fetched.result : undefined;
  const parsed = useMemo(() => parseCaseSteps(text), [text]);
  const steps = fromCase ? fromCase.steps : parsed;

  // Cada passo vira uma linha "título | dados | esperado", que o próprio parser já entende; quebras dentro dos campos viram espaço.
  const fetchCase = async () => {
    if (!onFetchZephyr || !caseKey.trim()) return;
    setFetching(true);
    setFetchError(null);
    try {
      const result = await onFetchZephyr(caseKey.trim());
      const lines = result.steps.map((s) => [s.title, s.testData ?? '', s.expected ?? ''].map((c) => c.replace(/\s*\n\s*/g, ' ').trim()).join(' | ').replace(/( \| )+$/, ''));
      const generated = lines.join('\n');
      setText(generated);
      setFetched({ text: generated, result });
      const extras = [result.objective && 'objetivo', result.precondition && 'pré-condição'].filter(Boolean).join(' e ');
      setFetchedName(`${result.key} · ${result.name}${extras ? ` (com ${extras})` : ''}`);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : String(err));
      setFetchedName(null);
      setFetched(null);
    } finally {
      setFetching(false);
    }
  };

  const create = async () => {
    // Se falhar, o texto colado continua na janela
    if (await onCreate(steps, fromCase)) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      closeOnEscape={false}
      closeOnBackdrop={false}
      size="xl"
      title="Passos do caso de teste"
      description="Cole os passos do caso (do Zephyr ou de qualquer lista): um por linha. Com colunas separadas por Tab ou por |, viram Passo, Dados de teste e Resultado esperado."
      footer={
        <>
          <button type="button" className={BTN} onClick={onClose}>
            Fechar
          </button>
          <button type="button" className={BTN_PRIMARY} disabled={busy || steps.length === 0} onClick={() => void create()}>
            <ListPlus className="w-4 h-4" /> Criar {steps.length > 0 ? `${steps.length} ${steps.length === 1 ? 'passo' : 'passos'}` : 'passos'}
          </button>
        </>
      }
    >
      <div className="space-y-3 pb-2">
        {onFetchZephyr && (
          <div className="space-y-2 rounded-[10px] border border-border bg-muted/20 p-3">
            <label htmlFor="case-steps-key" className="text-xs font-medium text-muted-foreground">Buscar do Zephyr pela chave do caso</label>
            <div className="flex gap-2">
              <input
                id="case-steps-key"
                className="h-9 flex-1 px-3 border border-input rounded-[10px] bg-card text-sm font-mono text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
                placeholder="Ex.: DDWMISSI-T923"
                value={caseKey}
                onChange={(e) => setCaseKey(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void fetchCase()}
              />
              <button type="button" className={BTN} disabled={fetching || !caseKey.trim()} onClick={() => void fetchCase()}>
                <DownloadCloud className="w-4 h-4" /> {fetching ? 'Buscando…' : 'Buscar'}
              </button>
            </div>
            {fetchedName && <p className="text-xs text-success">Carregado: {fetchedName}. Confira os passos abaixo antes de criar.</p>}
            {fetched && !fromCase && <p className="text-xs text-amber-700">Texto alterado: os passos serão criados como texto livre, sem vínculo com os passos do Zephyr (o resultado não será publicado por passo).</p>}
            {fetchError && <p className="text-xs text-red-600" role="alert">{fetchError}</p>}
          </div>
        )}
        <textarea
          data-autofocus
          className="w-full h-56 resize-y px-3 py-2 border border-input rounded-[10px] bg-card text-xs font-mono text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
          spellCheck={false}
          placeholder={'1. Abrir a tela de pedidos\n2. Informar o cliente | cliente 1234 | Dados do cliente carregados\n3. Salvar | | Mensagem de sucesso'}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {steps.length > 0 && (
          <ol className="max-h-48 overflow-auto space-y-1 rounded-[10px] border border-border bg-muted/20 p-2 text-xs">
            {steps.map((s, i) => (
              <li key={i} className="flex flex-col gap-0.5">
                <span className="font-medium text-foreground">
                  {i + 1}. {s.title}
                </span>
                {s.testData && <span className="text-muted-foreground pl-4">Dados: {s.testData}</span>}
                {s.expected && <span className="text-muted-foreground pl-4">Esperado: {s.expected}</span>}
              </li>
            ))}
          </ol>
        )}
        <p className="text-xs text-muted-foreground">
          Os passos entram sem print, como Pendente; tire o print em cada um depois. Até {CASE_STEPS_MAX} passos por vez.
        </p>
      </div>
    </Modal>
  );
};
