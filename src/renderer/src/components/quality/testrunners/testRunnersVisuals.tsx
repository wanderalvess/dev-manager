import React from 'react';
import { CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';

interface StatusIconProps {
  status: string;
  className?: string;
}

/** Ícone de status: aprovado, abortado/sem testes ou falha (qualquer outro valor). */
export const StatusIcon: React.FC<StatusIconProps> = ({ status, className = 'w-4 h-4' }) => {
  if (status === 'passed') return <CheckCircle2 className={`${className} text-success`} />;
  if (status === 'aborted' || status === 'no_tests') return <AlertTriangle className={`${className} text-warning`} />;
  return <XCircle className={`${className} text-danger`} />;
};
