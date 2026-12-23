import {
  checkSql,
  compareCheck,
  linkKey,
  MAX_CHECK_ROWS,
  pickExpected,
  type TestCompleteCheckRequest,
  type TestCompleteCheckResult
} from '../../../shared/testCompleteCheck';
import type { TestCompleteSettings } from '../../../shared/testCompleteSettings';
import type { DatabaseConnectionConfig, QueryResult } from '../../../shared/types';
import type { TestCompleteScenarioService } from './TestCompleteScenarioService';

type RunQuery = (config: DatabaseConnectionConfig, sql: string, maxRows: number) => Promise<QueryResult>;

/**
 * "Rodar e comparar": roda o SELECT de uma conferência na conexão do Hub ligada àquele banco do projeto.
 * O SQL sai sempre da leitura do projeto feita aqui; um por vez, e só quando a pessoa pede.
 */
export class TestCompleteCheckService {
  private busy = false;

  constructor(private readonly scenarios: Pick<TestCompleteScenarioService, 'read'>, private readonly runQuery: RunQuery) {}

  async run(settings: TestCompleteSettings, saved: DatabaseConnectionConfig[], request: TestCompleteCheckRequest): Promise<TestCompleteCheckResult> {
    if (this.busy) throw new Error('Já há uma consulta rodando. Espere ela terminar.');
    this.busy = true;
    try {
      return await this.check(settings, saved, request);
    } finally {
      this.busy = false;
    }
  }

  private async check(settings: TestCompleteSettings, saved: DatabaseConnectionConfig[], request: TestCompleteCheckRequest): Promise<TestCompleteCheckResult> {
    const detail = await this.scenarios.read(settings, request.projectId, request.scenarioId);
    const step = detail.result.steps.find((s) => s.number === request.step);
    const query = step?.queries[request.query];
    if (!step || step.kind !== 'check' || !query || query.changesData) {
      throw new Error('Esta consulta não é uma conferência do cenário. Atualize a página e tente de novo.');
    }
    const values = new Map(Object.entries(request.values).map(([name, value]) => [name.toLowerCase(), value]));
    const ready = checkSql(query.sql, values);
    if (ready.error !== null) throw new Error(ready.error);

    const linked = settings.links[linkKey(request.projectId, query.connection)];
    const connection = saved.find((c) => c.id === linked);
    if (!connection) throw new Error(`Ligue o banco “${query.connection}” a uma conexão do Hub em Configurações.`);
    if (connection.type !== 'oracle' && connection.type !== 'postgres') throw new Error('Só conexões Oracle ou PostgreSQL rodam a conferência.');

    const result = await this.runQuery(connection, ready.sql, MAX_CHECK_ROWS);
    if (!result.success) throw new Error(result.error || 'O banco recusou a consulta.');
    const table = pickExpected(step.expected, result.columns, request.query);
    if (!table) throw new Error('Este passo não tem valor esperado para comparar.');
    return {
      sql: ready.sql,
      connection: connection.name,
      rowCount: result.rowCount,
      truncated: result.truncated === true,
      ...compareCheck(table, values, result.columns, result.rows)
    };
  }
}
