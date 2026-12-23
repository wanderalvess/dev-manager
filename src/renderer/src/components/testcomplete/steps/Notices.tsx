import React from 'react';
import type { TestCompleteStepNotice } from '../../../../../shared/testCompleteStepTypes';
import { showUnknowns } from '../../../../../shared/testCompleteUnknown';
import { LONG_TEXT_CLASS } from '../Section';

const LABELS: Record<TestCompleteStepNotice['kind'], string> = {
  unread: 'Trecho não lido',
  assumed: 'Um valor depende desta condição, e valeu o primeiro caminho',
  repeated: 'Repete na automação, e aqui aparece uma vez só',
  limit: 'O cenário passou do limite de leitura, e o resto ficou de fora',
  sheet: 'Planilha com problema'
};

export const Notices: React.FC<{ notices: TestCompleteStepNotice[] }> = ({ notices }) =>
  notices.length === 0 ? null : (
    <ul className="space-y-1">
      {notices.map((notice, i) => (
        <li key={i} className={`text-xs rounded-lg border border-warning/40 bg-warning/10 px-3 py-1.5 text-foreground ${LONG_TEXT_CLASS}`}>
          <strong>{LABELS[notice.kind]}:</strong> {showUnknowns(notice.text)}{' '}
          <span className="text-muted-foreground">
            ({notice.file}, linha {notice.line})
          </span>
        </li>
      ))}
    </ul>
  );
