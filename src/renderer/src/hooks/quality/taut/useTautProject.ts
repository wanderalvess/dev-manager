import { useState, useEffect, useCallback } from 'react';
import type {
  AppSettings,
  TautProjectStatus,
  TautCoverageReport,
  TautSpecSummary
} from '../../../../../shared/types';
import { api } from '../../../services/apiBridge';
import { showToast } from '../../../components/ToastHost';
import { errorText } from '../../../utils/issueRunView';

export function useTautProject(settings: AppSettings | null) {
  const [projectStatus, setProjectStatus] = useState<TautProjectStatus | null>(null);
  const [coverageReport, setCoverageReport] = useState<TautCoverageReport | null>(null);
  const [specs, setSpecs] = useState<TautSpecSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingCoverage, setLoadingCoverage] = useState<boolean>(false);
  const [coverageError, setCoverageError] = useState<string | null>(null);
  const [syncingEnv, setSyncingEnv] = useState<boolean>(false);

  const loadProjectData = useCallback(async () => {
    setLoading(true);
    try {
      const [status, list] = await Promise.all([api.tautGetStatus(), api.tautListSpecs()]);
      setProjectStatus(status);
      setSpecs(list || []);
      setLoadError(null);
    } catch (err) {
      setLoadError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCoverage = useCallback(async () => {
    setLoadingCoverage(true);
    try {
      setCoverageReport(await api.tautGetCoverage());
      setCoverageError(null);
    } catch (err) {
      setCoverageError(errorText(err));
    } finally {
      setLoadingCoverage(false);
    }
  }, []);

  useEffect(() => {
    void loadProjectData();
    void loadCoverage();
  }, [settings?.tautProjectPath, loadProjectData, loadCoverage]);

  // Sincronizar .env com a conexão Oracle ativa
  const handleSyncEnv = async () => {
    setSyncingEnv(true);
    try {
      const res = await api.tautSyncEnv();
      showToast(res.message, 'success');
      void loadProjectData();
    } catch (err) {
      showToast(`Não foi possível atualizar o .env: ${errorText(err)}`, 'error');
    } finally {
      setSyncingEnv(false);
    }
  };

  return {
    projectStatus,
    coverageReport,
    specs,
    loading,
    loadError,
    loadingCoverage,
    coverageError,
    syncingEnv,
    loadProjectData,
    loadCoverage,
    handleSyncEnv
  };
}
