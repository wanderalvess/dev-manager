import { useState } from 'react';
import { api } from '../../../services/apiBridge';
import { showToast } from '../../ToastHost';
import { copyText } from '../../../utils/clipboard';
import { generateCurlCommand } from '../../../utils/curlUtils';
import { exampleFromSchema } from '../../../utils/swagger/specSchema';
import { buildSpecRequest, initialValues, missingRequired, usesEnvironmentToken } from '../../../utils/swagger/specRequest';
import type { SpecObject, SpecOperationModel, SpecSecurityScheme } from '../../../utils/swagger/specTypes';
import type { HttpResponseData } from '../../../../../shared/types';

/** O que todas as operações do documento usam para enviar: servidor, autorização e o ambiente do API Studio. */
export interface SpecExecutionContext {
  server: string;
  schemes: SpecSecurityScheme[];
  authValues: Record<string, string>;
  environmentVariables: Record<string, string>;
  environmentName?: string;
  activeToken?: string;
}

export function useSpecExecution(document: SpecObject, operation: SpecOperationModel, context: SpecExecutionContext) {
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [editedBody, setEditedBody] = useState<string | null>(null);
  const [response, setResponse] = useState<HttpResponseData | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  // Só o que a pessoa mudou fica guardado: editar a especificação atualiza os demais campos.
  const values = { ...initialValues(operation), ...edited };
  const schema = operation.requestBody?.schema;
  const body = editedBody ?? (schema ? JSON.stringify(exampleFromSchema(document, schema), null, 2) : '');

  const input = { server: context.server, operation, schemes: context.schemes, values, body, authValues: context.authValues };
  const withToken = usesEnvironmentToken(input);

  const execute = async () => {
    const missing = missingRequired(operation, values, body);
    if (missing.length) {
      showToast(`Preencha: ${missing.join(', ')}.`, 'info');
      return;
    }
    setIsRunning(true);
    setResponse(null);
    try {
      setResponse(
        await api.httpExecute({
          request: buildSpecRequest(input),
          environmentVariables: context.environmentVariables,
          activeToken: withToken ? context.activeToken : undefined
        })
      );
    } catch (error: any) {
      showToast(error?.message || 'Não foi possível executar a requisição.', 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const copyCurl = async () => {
    const command = generateCurlCommand(
      buildSpecRequest(input),
      context.environmentVariables,
      withToken ? context.activeToken : undefined
    );
    if (await copyText(command)) showToast('Comando cURL copiado.');
    else showToast('Não foi possível copiar o cURL.', 'error');
  };

  return {
    values,
    setValue: (key: string, value: string) => setEdited((current) => ({ ...current, [key]: value })),
    body,
    setBody: setEditedBody,
    response,
    isRunning,
    usesEnvironmentToken: withToken && Boolean(context.activeToken || context.environmentVariables.TOKEN),
    execute,
    copyCurl
  };
}
