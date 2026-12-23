import React from 'react';
import { SchemaView } from './SchemaView';
import { statusTone } from '../../../utils/swagger/statusTone';
import type { SpecObject, SpecResponseModel } from '../../../utils/swagger/specTypes';

export const SpecResponses: React.FC<{ document: SpecObject; responses: SpecResponseModel[] }> = ({ document, responses }) => (
  <ul className="rounded-md border border-border divide-y divide-border">
    {responses.map((response) => (
      <li key={response.code} className="p-2">
        <div className="flex items-baseline gap-2">
          <span className={`font-mono text-xs font-bold ${statusTone(response.code)}`}>{response.code}</span>
          <span className="text-xs text-foreground">{response.description}</span>
        </div>
        {response.schema && <SchemaView document={document} schema={response.schema} example={response.example} />}
      </li>
    ))}
  </ul>
);
