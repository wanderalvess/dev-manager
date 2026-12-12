# API Scenario Evidence Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an explicit MCP tool that materializes a saved API scenario run as a Hub Evidence session and files in the standard evidence folder.

**Architecture:** Keep `qa_run_api_scenario` and its `scenario-runs` history unchanged. Add a focused service that resolves a history ID or API `requestId`, uses the existing `EvidenceService` to create a QA/development session and HTML report, and maintains a small index beside the config file to make repeated exports idempotent. Expose that service through a write-confirming MCP tool; the user explicitly invokes it after a run.

**Tech Stack:** TypeScript, Zod, MCP SDK, existing `ScenarioHistoryService`, `EvidenceService`, Vitest.

---

## Files and responsibilities

- Create `src/main/services/ScenarioEvidenceService.ts`: resolve an API history record, map optional metadata and rules into an Evidence session, persist the report, and prevent duplicate exports.
- Create `src/main/services/ScenarioEvidenceService.test.ts`: use temporary config/evidence directories and the real file-backed services to prove resolution, mapping, idempotency, and on-disk output.
- Create `src/mcp/tools/scenarioEvidenceTools.ts`: register `qa_save_scenario_run_as_evidence`, validate arguments, and return the evidence session ID and paths.
- Create `src/mcp/tools/scenarioEvidenceTools.test.ts`: exercise registered tool behavior with service doubles.
- Modify `src/mcp/index.ts`: register the new tool with the shared config/history services.
- Modify `src/mcp/toolSafety.ts` and `src/mcp/toolSafety.test.ts`: classify the filesystem-writing tool as destructive and cover readonly filtering.
- Create `src/renderer/src/components/help/faq/scenarioEvidenceFaq.tsx`; modify `src/renderer/src/components/help/helpData.tsx` to register the FAQ.
- Modify `docs/MCP_TOOLS.md` and `CHANGELOG.md`: document the explicit export flow and the new MCP tool.

## Task 1: Implement the file-backed conversion service

**Files:**
- Create: `src/main/services/ScenarioEvidenceService.ts`
- Test: `src/main/services/ScenarioEvidenceService.test.ts`

- [ ] **Step 1: Write tests for exporting an API run by its history ID**

Create a temporary directory per test. Point `ConfigService.getConfigFilePath()` at `<temp>/config.json`, create a real `ScenarioHistoryService`, save a `ScenarioRunRecord` of kind `api`, and construct the service with that history and an `EvidenceService` rooted at `<temp>/evidencias`.

Use an API result with request ID `dm-test-123`, one passed rule and one failed rule, a masked `Authorization` header, response body, and Markdown. Call `saveRunAsEvidence(historyRecord.id, { issueKey: 'MATCON-123', kind: 'qa', responsible: 'Analista', version: '1.2.3' })`. Assert that:

```ts
expect(result.session.task).toBe('MATCON-123');
expect(result.session.kind).toBe('qa');
expect(result.session.tester).toBe('Analista');
expect(result.session.environment).toBe('1.2.3');
expect(result.session.steps).toHaveLength(2);
expect(result.session.steps.map((step) => step.result)).toEqual(['passed', 'failed']);
expect(result.session.steps[0].blocks?.[0]).toMatchObject({
  kind: 'api',
  phase: 'single',
  meta: expect.stringContaining('dm-test-123')
});
expect(result.session.steps[0].blocks?.[0].request).not.toContain('real-token');
expect(result.reportPath).toMatch(/\.html$/);
expect(fs.existsSync(path.join(result.evidencePath, 'session.json'))).toBe(true);
expect(fs.existsSync(result.reportPath)).toBe(true);
expect(evidenceService.list().map((item) => item.id)).toContain(result.session.id);
```

- [ ] **Step 2: Run the service test and confirm it fails**

Run: `npx vitest run src/main/services/ScenarioEvidenceService.test.ts`

Expected: FAIL because `ScenarioEvidenceService` and `saveRunAsEvidence` do not exist.

- [ ] **Step 3: Add the minimal service contract and input/result types**

Define `ScenarioEvidenceMetadata` with optional `issueKey`, `kind: 'dev' | 'qa'`, `responsible`, and `version`; define `ScenarioEvidenceResult` with `session`, `evidencePath`, `reportPath`, `historyRunId`, and `alreadySaved`.

The service constructor accepts `Pick<ConfigService, 'getConfigFilePath'>`, a `ScenarioHistoryService`-compatible dependency, and a real `EvidenceService`. Implement `saveRunAsEvidence(executionId: string, metadata?: ScenarioEvidenceMetadata)`. Resolve first with `history.get(executionId)`; if absent, inspect `history.list('api')`, call `history.get(item.id)` for each item, and compare `api.requestId`. Reject a missing record and any record without `kind === 'api'` and `api`.

- [ ] **Step 4: Map each API rule to an Evidence step**

For each `ApiRuleResult`, call `EvidenceService.addStep(..., null, rule.label, undefined, { expected: rule.expected })`, then `updateStep` with `actual` and `result: rule.passed ? 'passed' : 'failed'`. Attach one `kind: 'api'`, `phase: 'single'` block to the first step; store the masked request as formatted JSON, the masked response as formatted JSON, and `HTTP <status> · <duration> ms · requestId <requestId>` in `meta`.

If the run has no rules (for example, authentication failed before the request), create one step titled `Execução da API`, with `passed` only when `api.success` is true and otherwise `failed`; use the run error or HTTP status/body in `actual` and include the available masked request/response. Do not create an empty Evidence session.

Create the session with `task: metadata.issueKey ?? ''`, `title: run.scenarioName`, `kind: metadata.kind ?? 'dev'`, `tester: metadata.responsible`, and `environment: metadata.version`. Generate the HTML using `evidenceService.generateReport(session.id, false)`; do not request PDF rendering from the MCP process.

- [ ] **Step 5: Persist an idempotency index beside the config**

Use `<dirname(configService.getConfigFilePath())>/scenario-evidence-index.json` to map the stable history record ID to the Evidence session ID. Include the history record ID in the API block metadata as well as the requestId. Serialize exports through a per-service promise queue so concurrent calls in the MCP process cannot create duplicate sessions. Read the index before creating a session; if it points to an existing session, return that session with `alreadySaved: true`. If its target session was deleted in the Evidence page, remove the stale mapping and continue.

Write the updated index via a sibling `.tmp` file followed by `rename`. If mapping steps, session creation, or report generation fails, remove the just-created session with `EvidenceService.deleteSession` before rethrowing. If index reading/writing fails, return an explicit error; never return a success-shaped result without a durable index and report.

- [ ] **Step 6: Cover requestId resolution, defaults, idempotency, and errors**

Add tests that:

```ts
expect((await service.saveRunAsEvidence('dm-test-123')).session.kind).toBe('dev');
expect((await service.saveRunAsEvidence('dm-test-123')).alreadySaved).toBe(true);
await expect(service.saveRunAsEvidence('missing-run')).rejects.toThrow(/não encontrada/i);
await expect(service.saveRunAsEvidence(authLockoutRecord.id)).rejects.toThrow(/Validação de API/i);
```

Also assert that lookup by the history record ID and `requestId` returns the same session, that an omitted issue key yields the `sem-tarefa` folder, and that response/request evidence contains no configured bearer token.

- [ ] **Step 7: Run focused service tests and commit**

Run: `npx vitest run src/main/services/ScenarioEvidenceService.test.ts src/main/services/ApiScenarioService.test.ts src/main/services/EvidenceService.test.ts`

Expected: all selected tests pass.

```powershell
git add -- src/main/services/ScenarioEvidenceService.ts src/main/services/ScenarioEvidenceService.test.ts
git commit -m "feat(evidence): exporta execucoes da API" -m "Cria sessoes de evidencia a partir do historico da validacao de API." -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

## Task 2: Expose explicit saving through MCP

**Files:**
- Create: `src/mcp/tools/scenarioEvidenceTools.ts`
- Test: `src/mcp/tools/scenarioEvidenceTools.test.ts`
- Modify: `src/mcp/index.ts`
- Modify: `src/mcp/toolSafety.ts`
- Test: `src/mcp/toolSafety.test.ts`

- [ ] **Step 1: Test MCP tool registration, inputs, and failure forwarding**

Use a fake MCP server that captures `registerTool` handlers and a fake `ScenarioEvidenceService`. Verify the tool is named `qa_save_scenario_run_as_evidence`, passes `executionId`, `issueKey`, `kind`, `responsible`, and `version` to `saveRunAsEvidence`, returns the service result through the existing `ok` wrapper, and forwards a thrown persistence error through `fail`.

- [ ] **Step 2: Run the MCP tool test and confirm it fails**

Run: `npx vitest run src/mcp/tools/scenarioEvidenceTools.test.ts`

Expected: FAIL because the tool module and registration do not exist.

- [ ] **Step 3: Register the tool with an explicit write schema**

Implement `registerScenarioEvidenceTools(server, { scenarioEvidenceService, ok, fail })`. Its Zod schema requires `executionId` and makes the metadata optional:

```ts
inputSchema: {
  executionId: z.string().min(1).describe('ID do histórico ou requestId da execução da API'),
  issueKey: z.string().optional().describe('Número da issue Jira; sem ele, a pasta será sem-tarefa'),
  kind: z.enum(['dev', 'qa']).optional().describe('Tipo da evidência; padrão dev'),
  responsible: z.string().optional().describe('Nome do responsável'),
  version: z.string().optional().describe('Versão para preencher Ambiente/versão')
}
```

Return the service result, including `historyRunId`, `session.id`, `evidencePath`, `reportPath`, and `alreadySaved`. Catch service errors only at this tool boundary and return `fail` with the original clear message.

- [ ] **Step 4: Wire the shared config/history state and classify the new tool**

In `src/mcp/index.ts`, create one `ScenarioHistoryService(configService)` instance and pass it to both history and evidence MCP registrations. Construct `ScenarioEvidenceService` with the same `configService` and history instance. Configure its existing `EvidenceService` with `rootDir: path.join(path.dirname(configService.getConfigFilePath()), 'evidencias')`, `getSettings: () => configService.getSettings()`, global `fetch`, and a PDF renderer that throws if called; the service must call `generateReport(id, false)`.

Add `qa_save_scenario_run_as_evidence` to `DESTRUCTIVE_TOOLS`. Extend `toolSafety.test.ts` to assert `classifyTool(...) === 'destructive'`, `annotationsFor(...)` sets `destructiveHint: true`, and readonly mode rejects it.

- [ ] **Step 5: Run tool and safety tests, then commit**

Run: `npx vitest run src/mcp/tools/scenarioEvidenceTools.test.ts src/mcp/toolSafety.test.ts`

Expected: all selected tests pass.

```powershell
git add -- src/mcp/tools/scenarioEvidenceTools.ts src/mcp/tools/scenarioEvidenceTools.test.ts src/mcp/index.ts src/mcp/toolSafety.ts src/mcp/toolSafety.test.ts
git commit -m "feat(mcp): grava execucoes como evidencias" -m "Adiciona tool explicita para materializar execucoes da API na tela Evidencias." -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

## Task 3: Document the user-visible workflow

**Files:**
- Create: `src/renderer/src/components/help/faq/scenarioEvidenceFaq.tsx`
- Modify: `src/renderer/src/components/help/helpData.tsx`
- Modify: `docs/MCP_TOOLS.md`
- Modify: `CHANGELOG.md`

- [ ] **Step 1: Add a focused FAQ module**

Document that `qa_run_api_scenario` creates a run in scenario history, while `qa_save_scenario_run_as_evidence` is the explicit step that creates an item in **Evidências** and a folder under `evidencias`. Explain how to find the execution ID with `qa_list_scenario_runs`, that `requestId` also works, and that issue/type/responsible/version are optional with `dev` as default.

- [ ] **Step 2: Register the FAQ and update MCP documentation**

Import `getScenarioEvidenceFaq()` into `helpData.tsx` and spread its entries into `getFaqList`. In `docs/MCP_TOOLS.md`, add the new tool to the QA section with its optional inputs, output paths, and an example prompt. Recalculate the documented MCP tool count from the registered catalog rather than guessing.

- [ ] **Step 3: Add an unreleased changelog entry**

Under `## [Não lançado]` → `### Adicionado`, state in Brazilian Portuguese that an MCP tool explicitly saves API run evidence in the Hub Evidence screen and folder, including its report.

- [ ] **Step 4: Run documentation-related checks and commit**

Run: `npx eslint src/renderer/src/components/help/faq/scenarioEvidenceFaq.tsx src/renderer/src/components/help/helpData.tsx`

Expected: exit code 0 with no warnings.

```powershell
git add -- src/renderer/src/components/help/faq/scenarioEvidenceFaq.tsx src/renderer/src/components/help/helpData.tsx docs/MCP_TOOLS.md CHANGELOG.md
git commit -m "docs(evidence): documenta exportacao MCP" -m "Explica como salvar execucoes de API no historico visual e na pasta Evidencias." -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

## Task 4: Verify the end-to-end contract

**Files:** no additional source files.

- [ ] **Step 1: Run all targeted tests together**

Run: `npx vitest run src/main/services/ScenarioEvidenceService.test.ts src/mcp/tools/scenarioEvidenceTools.test.ts src/mcp/toolSafety.test.ts src/main/services/ApiScenarioService.test.ts src/main/services/EvidenceService.test.ts`

Expected: all test files pass.

- [ ] **Step 2: Run lint, build, and file-size checks**

Run:

```powershell
npx eslint src/main/services/ScenarioEvidenceService.ts src/main/services/ScenarioEvidenceService.test.ts src/mcp/tools/scenarioEvidenceTools.ts src/mcp/tools/scenarioEvidenceTools.test.ts src/mcp/index.ts src/mcp/toolSafety.ts src/mcp/toolSafety.test.ts src/renderer/src/components/help/faq/scenarioEvidenceFaq.tsx src/renderer/src/components/help/helpData.tsx
npm run build
npm run build:mcp
npm run check:file-size
```

Expected: lint and builds exit 0; file-size output reports no newly oversized code files. Existing unrelated size warnings are recorded without expanding scope.

- [ ] **Step 3: Review the final diff and commit verification-only fixes**

Run: `git diff --check; git status --short; git --no-pager diff --stat`

Expected: no whitespace errors, only the implementation/documentation changes from Tasks 1–3 remain, and the previous WTA-authentication work is not accidentally included in these commits.

If verification requires a fix, amend only the affected task files in a new Conventional Commit with the Copilot co-author trailer; do not amend prior commits.
