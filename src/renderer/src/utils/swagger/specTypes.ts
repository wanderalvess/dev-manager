/** Modelo único que o preview consome, venha a especificação de Swagger 2.0 ou de OpenAPI 3.x. */

export type SpecObject = Record<string, any>;

export type SpecFormat = 'json' | 'yaml';

export interface SpecIssue {
  severity: 'error' | 'warning';
  message: string;
  /** Onde o problema está dentro do documento (ex.: `paths./count.get`). */
  path?: string;
  /** Posição no texto, só para erro de sintaxe (começa em 1). */
  line?: number;
  column?: number;
}

export type SpecParameterLocation = 'query' | 'path' | 'header' | 'formData' | 'cookie';

export interface SpecParameter {
  name: string;
  in: SpecParameterLocation;
  description: string;
  required: boolean;
  type: string;
  defaultValue?: string;
  example?: string;
  options?: string[];
}

export interface SpecRequestBodyModel {
  contentType: string;
  required: boolean;
  description: string;
  schema?: SpecObject;
}

export interface SpecResponseModel {
  code: string;
  description: string;
  schema?: SpecObject;
  example?: unknown;
}

export interface SpecOperationModel {
  /** `GET /count`: estável entre edições, serve de chave na tela. */
  id: string;
  method: string;
  path: string;
  summary: string;
  description: string;
  operationId: string;
  deprecated: boolean;
  parameters: SpecParameter[];
  requestBody?: SpecRequestBodyModel;
  responses: SpecResponseModel[];
  /** Nomes das definições de segurança exigidas. */
  security: string[];
}

export interface SpecSecurityScheme {
  key: string;
  type: 'apiKey' | 'basic' | 'bearer' | 'oauth2' | 'other';
  /** Nome do header ou do parâmetro, quando `apiKey`. */
  name: string;
  in: string;
  description: string;
}

export interface SpecTagGroup {
  name: string;
  description: string;
  operations: SpecOperationModel[];
}

export interface SpecModel {
  /** O documento como o preview o enxerga (sem `{{variavel}}`); é nele que os `$ref` são resolvidos. */
  document: SpecObject;
  versionLabel: string;
  title: string;
  version: string;
  description: string;
  contact: { name?: string; url?: string; email?: string };
  license: { name?: string; url?: string };
  /** URLs base sugeridas para o Executar; podem ter `{{variavel}}` do API Studio. */
  servers: string[];
  basePath: string;
  tags: SpecTagGroup[];
  securitySchemes: SpecSecurityScheme[];
  models: Array<{ name: string; schema: SpecObject }>;
}
