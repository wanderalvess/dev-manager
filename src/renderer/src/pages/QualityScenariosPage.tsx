import React, { useEffect, useState } from 'react';
import { BookOpen, History } from 'lucide-react';
import { ScenarioValidationGuide } from '../components/help/guides/ScenarioValidationGuide';
import { ApiScenarioPanel } from '../components/quality/apiScenarios/ApiScenarioPanel';
import { AuthLockoutPanel } from '../components/quality/lockout/AuthLockoutPanel';
import { QualityPageShell } from '../components/quality/page/QualityPageShell';
import { ScenarioHistoryModal } from '../components/quality/scenarios/ScenarioHistoryModal';
import { UI_BUTTON_CLASS } from '../components/ui/LoadState';
import { Modal } from '../components/ui/Modal';
import { ValidationScenarioTabs } from '../components/quality/scenarios/ValidationScenarioTabs';
import { usePageRefresh } from '../hooks/app/usePageRefresh';
import { useScenarioHistory } from '../hooks/quality/scenarios/useScenarioHistory';
import {
  VALIDATION_SCENARIO_STORAGE_KEY,
  resolveScenarioId,
  type ValidationScenarioId
} from '../utils/validationScenarios';

const SCENARIO_PANELS: Record<ValidationScenarioId, React.FC> = {
  'auth-lockout': AuthLockoutPanel,
  'api-check': ApiScenarioPanel
};

function readStoredScenario(): ValidationScenarioId {
  try {
    return resolveScenarioId(window.localStorage.getItem(VALIDATION_SCENARIO_STORAGE_KEY));
  } catch {
    return resolveScenarioId(null);
  }
}

/** Validação de Cenários: testes de comportamento do WinThor em homologação, um cenário por aba. */
export const QualityScenariosPage: React.FC = () => {
  const [active, setActive] = useState<ValidationScenarioId>(readStoredScenario);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const history = useScenarioHistory();
  usePageRefresh('quality-scenarios', history.reload);

  const openHistory = () => {
    setHistoryOpen(true);
    void history.reload();
  };
  const closeHistory = () => {
    setHistoryOpen(false);
    history.setOpened(null);
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(VALIDATION_SCENARIO_STORAGE_KEY, active);
    } catch {
      // Sem armazenamento local: a aba só não é lembrada
    }
  }, [active]);

  return (
    <QualityPageShell
      page="quality-scenarios"
      description="Testes de comportamento do WinThor em homologação, com relatório para o Jira."
      tabs={<ValidationScenarioTabs active={active} onChange={setActive} />}
      actions={
        <>
          <button type="button" onClick={() => setGuideOpen(true)} className={UI_BUTTON_CLASS}>
            <BookOpen className="w-3.5 h-3.5" />
            Como usar
          </button>
          <button type="button" onClick={openHistory} className={UI_BUTTON_CLASS}>
            <History className="w-3.5 h-3.5" />
            Histórico ({history.runs.length})
          </button>
        </>
      }
    >
      {/* Os painéis ficam montados: trocar de aba não perde o que foi digitado nem o teste em andamento */}
      {(Object.keys(SCENARIO_PANELS) as ValidationScenarioId[]).map((id) => {
        const Panel = SCENARIO_PANELS[id];
        return (
          <div key={id} hidden={id !== active} className="flex-1 min-h-0 overflow-y-auto">
            <Panel />
          </div>
        );
      })}
      <ScenarioHistoryModal open={historyOpen} onClose={closeHistory} history={history} />
      {/* O mesmo manual da Central de Ajuda → Guias */}
      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        size="xl"
        ariaLabel="Validação de Cenários: manual de uso"
        footer={
          <button type="button" onClick={() => setGuideOpen(false)} className="h-9 px-4 rounded-[10px] bg-muted hover:bg-muted/80 text-xs font-medium text-foreground">
            Fechar
          </button>
        }
      >
        <ScenarioValidationGuide />
      </Modal>
    </QualityPageShell>
  );
};
