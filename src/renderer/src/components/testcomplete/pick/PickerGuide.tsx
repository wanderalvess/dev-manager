import React from 'react';
import { Section } from '../Section';

const STEPS = [
  'No TestComplete, exporte o log em File › Export Log, no formato .mht, ou baixe o .mht da pipeline.',
  'Se o log veio em .zip ou .7z, descompacte antes.',
  'Escolha os logs da mesma suíte. Eles são ordenados pela data gravada no log, e não pelo nome do arquivo.',
  'Clique em Analisar execução (um log) ou em Comparar execuções (dois ou mais).'
];

export const PickerGuide: React.FC = () => (
  <Section title="Como funciona">
    <ol className="list-decimal pl-4 space-y-2 text-xs text-muted-foreground leading-relaxed">
      {STEPS.map((step) => <li key={step}>{step}</li>)}
    </ol>
    <p className="text-xs text-muted-foreground leading-relaxed mt-3 pt-3 border-t border-border">
      Os arquivos não são alterados e nada sai desta máquina. Log em pasta de rede precisa ser copiado para uma pasta local.
    </p>
  </Section>
);
