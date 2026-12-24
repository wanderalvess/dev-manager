import { useCallback, useEffect, useState } from 'react';
import { parseJiraIssueKey } from '../../../../shared/jiraIssueVersions';
import {
  cycleProblems,
  emptyStep,
  parseCaseKeys,
  projectKeyOf,
  publishProblems,
  type ZephyrCaseDraft,
  type ZephyrFieldValue,
  type ZephyrProjectInfo,
  type ZephyrPublishInput,
  type ZephyrServerOption,
  type ZephyrSuggestedCase
} from '../../../../shared/zephyrCases';
import { errorText } from '../../components/qaZephyr/styles';
import { requestConfirm } from '../../components/ui/confirmService';
import { cycleDraftForIssue } from '../../utils/zephyrCycleDraft';

const STORE = 'qaZephyr.publish';
type Fields = Record<string, ZephyrFieldValue>;
interface Saved { issue: string; workspace: string; serverId: string; folder: string; cases: ZephyrCaseDraft[] }

export const newCase = (from?: ZephyrSuggestedCase): ZephyrCaseDraft => ({ id: crypto.randomUUID(), ...(from ?? { name: '', objective: '', precondition: '', steps: [emptyStep()] }) });
const isBlank = (c: ZephyrCaseDraft) => !c.name.trim() && !c.objective.trim() && !c.precondition.trim() && c.steps.every((s) => !s.description.trim() && !s.testData.trim() && !s.expectedResult.trim());

function load(): Partial<Saved> {
  try {
    return (JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {}) as Partial<Saved>;
  } catch {
    return {};
  }
}

/** Estado da aba "Publicar no Zephyr". O rascunho fica salvo neste computador até os casos serem publicados. */
export function useZephyrPublish(isActive: boolean) {
  const [saved] = useState(load);
  const [servers, setServers] = useState<ZephyrServerOption[] | null>(null);
  const [serversError, setServersError] = useState<string | null>(null);
  const [loadedIssue, setLoadedIssue] = useState('');
  const [serverId, setServerId] = useState(saved.serverId ?? '');
  const [issue, setIssue] = useState(saved.issue ?? '');
  const [workspace, setWorkspace] = useState(saved.workspace ?? '');
  const [folder, setFolder] = useState(saved.folder ?? '');
  const [priority, setPriority] = useState('');
  const [cases, setCases] = useState<ZephyrCaseDraft[]>(() => (saved.cases?.length ? saved.cases : [newCase()]));
  const [project, setProject] = useState<ZephyrProjectInfo | null>(null);
  const [caseFields, setCaseFields] = useState<Fields>({});
  const [cycleFields, setCycleFields] = useState<Fields>({});
  const [cycleName, setCycleName] = useState('');
  const [cycleKeys, setCycleKeys] = useState('');
  const [failures, setFailures] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<'' | 'project' | 'suggest' | 'publish' | 'cycle'>('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const issueKey = parseJiraIssueKey(issue) ?? '';
  const projectKey = issueKey ? projectKeyOf(issueKey) : '';
  // O que foi carregado vale só para a issue da carga: trocar de issue pede para carregar de novo antes de publicar
  const ready = !!project && project.projectKey === projectKey && loadedIssue === issueKey;
  const usable = servers?.filter((s) => s.supported) ?? [];

  const loadServers = useCallback(async () => {
    try {
      const list = await window.electronAPI.zephyrCasesServers();
      setServers(list);
      setServersError(null);
      const ok = list.filter((s) => s.supported);
      setServerId((prev) => (ok.some((s) => s.id === prev) ? prev : ok[0]?.id ?? ''));
    } catch (err) {
      setServersError(errorText(err));
    }
  }, []);

  useEffect(() => {
    if (isActive) void loadServers();
  }, [isActive, loadServers]);

  useEffect(() => {
    localStorage.setItem(STORE, JSON.stringify({ issue, workspace, serverId, folder, cases } satisfies Saved));
  }, [issue, workspace, serverId, folder, cases]);

  const run = async (kind: Exclude<typeof busy, ''>, fn: () => Promise<void>) => {
    setBusy(kind);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setMessage({ ok: false, text: errorText(err) });
    } finally {
      setBusy('');
    }
  };

  const target = { serverId, projectKey, workspace };
  const loadProject = () =>
    run('project', async () => {
      const info = await window.electronAPI.zephyrCasesProject(target);
      const changedIssue = loadedIssue !== issueKey;
      // Outra issue do mesmo projeto: os campos já preenchidos continuam valendo
      if (!(changedIssue && project?.projectKey === info.projectKey)) {
        setCaseFields(info.caseDefaults);
        setCycleFields(info.cycleDefaults);
        setPriority('');
      }
      const cycle = cycleDraftForIssue({ issueKey: loadedIssue, name: cycleName, keys: cycleKeys }, issueKey);
      setProject(info);
      setLoadedIssue(issueKey);
      setCycleName(cycle.name);
      setCycleKeys(cycle.keys);
      if (changedIssue) setFailures({});
      if (info.warnings.length) setMessage({ ok: false, text: `Projeto carregado, com ressalvas: ${info.warnings.join(' ')}` });
    });

  const suggest = () =>
    run('suggest', async () => {
      const list = await window.electronAPI.zephyrCasesSuggest(issueKey);
      setCases((prev) => [...prev.filter((c) => !isBlank(c)), ...list.map(newCase)]);
      setMessage({ ok: true, text: `${list.length} caso(s) sugerido(s). Revise cada um antes de publicar: a IA pode errar.` });
    });

  const publishInput: ZephyrPublishInput = { ...target, issueKey, folder, priority, customFields: caseFields, cases };
  const problems = ready ? publishProblems(publishInput, project.caseFields) : [];
  const publish = () =>
    run('publish', async () => {
      setFailures({});
      const res = await window.electronAPI.zephyrCasesPublish(publishInput);
      const done = new Set(res.created.map((c) => c.id));
      setCases((prev) => {
        const rest = prev.filter((c) => !done.has(c.id));
        return rest.length ? rest : [newCase()];
      });
      setFailures(Object.fromEntries(res.failed.map((f) => [f.id, f.error])));
      const keys = res.created.map((c) => c.key).filter(Boolean);
      setCycleKeys((prev) => [prev.trim(), ...keys].filter(Boolean).join('\n'));
      setMessage({
        ok: res.failed.length === 0,
        text: [`${res.created.length} caso(s) criado(s)${keys.length ? `: ${keys.join(', ')}` : ''}.`, res.failed.length ? `${res.failed.length} não confirmado(s): veja o motivo em cada caso antes de reenviar.` : '', ...res.warnings].filter(Boolean).join(' ')
      });
    });

  const parsedKeys = parseCaseKeys(cycleKeys);
  const cycleInput = { ...target, issueKey, name: cycleName, folder: '', caseKeys: [...parsedKeys.keys, ...parsedKeys.invalid], customFields: cycleFields };
  const cycleIssues = ready ? cycleProblems(cycleInput, project.cycleFields) : [];
  const createCycle = () =>
    run('cycle', async () => {
      const res = await window.electronAPI.zephyrCasesCreateCycle(cycleInput);
      setCycleKeys('');
      setMessage({ ok: true, text: [`Ciclo ${res.key} criado com ${cycleInput.caseKeys.length} caso(s).`, ...res.warnings].join(' ') });
    });

  const removeCase = async (id: string) => {
    const index = cases.findIndex((c) => c.id === id);
    if (index < 0) return;
    if (!isBlank(cases[index])) {
      const ok = await requestConfirm({
        title: 'Remover este caso?',
        message: `${cases[index].name.trim() ? `"${cases[index].name.trim()}"` : `O caso ${index + 1}`} sai do rascunho e o texto digitado é perdido.`,
        confirmLabel: 'Remover',
        tone: 'danger'
      });
      if (!ok) return;
    }
    setCases((p) => {
      const rest = p.filter((c) => c.id !== id);
      return rest.length ? rest : [newCase()];
    });
  };

  return {
    servers, serversError, loadServers, usable, serverId, issue, issueKey, projectKey, workspace, folder, priority, cases, project: ready ? project : null,
    caseFields, cycleFields, cycleName, cycleKeys, failures: loadedIssue === issueKey ? failures : {}, busy, message, problems, cycleIssues,
    setServerId: (id: string) => { setServerId(id); setProject(null); },
    setWorkspace: (dir: string) => { setWorkspace(dir); setProject(null); },
    setIssue, setFolder, setPriority, setCycleName, setCycleKeys,
    setCaseField: (name: string, v: ZephyrFieldValue) => setCaseFields((p) => ({ ...p, [name]: v })),
    setCycleField: (name: string, v: ZephyrFieldValue) => setCycleFields((p) => ({ ...p, [name]: v })),
    updateCase: (next: ZephyrCaseDraft) => setCases((p) => p.map((c) => (c.id === next.id ? next : c))),
    removeCase,
    addCase: () => setCases((p) => [...p, newCase()]),
    loadProject, suggest, publish, createCycle
  };
}
