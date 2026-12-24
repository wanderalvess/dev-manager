import { useState } from 'react';
import type { TautCsvIntakeResult } from '../../../../../shared/types';
import { api } from '../../../services/apiBridge';
import { showToast } from '../../../components/ToastHost';
import { errorText } from '../../../utils/issueRunView';

export function useTautIntake() {
  const [csvFileName, setCsvFileName] = useState<string>('');
  const [processingIntake, setProcessingIntake] = useState<boolean>(false);
  const [intakeResult, setIntakeResult] = useState<TautCsvIntakeResult | null>(null);

  const handleProcessIntake = async () => {
    if (!csvFileName.trim()) return;
    setProcessingIntake(true);
    try {
      const res = await api.tautProcessIntake(csvFileName.trim());
      setIntakeResult(res);
      showToast(`Roteiro de ${res.module} gerado com ${res.scenariosCount} caso(s).`, 'success');
    } catch (err) {
      setIntakeResult(null);
      showToast(`Não foi possível ler o CSV: ${errorText(err)}`, 'error');
    } finally {
      setProcessingIntake(false);
    }
  };

  return {
    csvFileName,
    setCsvFileName,
    processingIntake,
    intakeResult,
    handleProcessIntake
  };
}
