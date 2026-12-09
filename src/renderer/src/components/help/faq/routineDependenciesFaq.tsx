import React from 'react';
import type { FaqItem } from '../helpData';

const C: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <code className="font-mono text-primary font-bold">{children}</code>
);
const B: React.FC<{ children: React.ReactNode }> = ({ children }) => <strong className="text-foreground">{children}</strong>;

/** Ajuda do botão "Rotina 814" do Catálogo de Rotinas (dependências de banco que impedem a rotina de abrir). */
export function getRoutineDependenciesFaq(): FaqItem[] {
  return [
    {
      id: 'routine-814-dependencies',
      question: 'A rotina 814 não abre e pede "É necessário atualizar as rotinas abaixo". Como resolvo pelo Hub?',
      category: 'Catálogo de Rotinas',
      tags: ['rotina 814', '814', 'pcinf000', 'atualizar dependencias', 'logistica', 'permissao_acesso.930', 'migrations', 'wta', 'banco', 'versao minima'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Ao abrir a 814, o WinThor avisa que faltam objetos de banco com versão mínima (hoje <C>LOGISTICA</C> e <C>PERMISSAO_ACESSO.930</C>). O Hub faz o
            mesmo que o botão <B>Atualizar dependências</B> do PCINF000:
          </p>
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>
              No <B>Catálogo de Rotinas</B> (<kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-2xs text-foreground font-bold">Alt+6</kbd>),
              clique em <B>Rotina 814</B>.
            </li>
            <li>
              O Hub consulta o WTA e mostra, para cada objeto, a versão <B>instalada</B> e a <B>disponível</B>. Um alerta amarelo indica o que está
              pendente (versão instalada <C>00.00.00.000</C> quer dizer que não está instalado).
            </li>
            <li>
              Clique em <B>Atualizar dependências</B> e confirme. O Hub atualiza os pendentes um a um e reconsulta; quando tudo ficar verde, use{' '}
              <B>Abrir rotina 814</B>.
            </li>
          </ol>
          <p>
            <B>Atenção:</B> isso <B>altera o banco do WTA</B>. Use em homologação ou na sua máquina de desenvolvimento, e só quando o aviso da rotina pedir. O
            botão só fica ativo quando há algo pendente e atualizável.
          </p>
          <p>
            <B>Se der erro:</B> &quot;WTA recusou a busca (HTTP 401/403)&quot; quer dizer que o login do WTA em Configurações está errado ou expirou; &quot;WTA
            inacessível&quot; quer dizer que o Karaf/WTA não está no ar (confira a URL do WTA); &quot;O WTA não retornou: X&quot; significa que o objeto não existe
            naquela versão do WTA. Uma atualização parcial mostra quais objetos falharam.
          </p>
        </div>
      )
    }
  ];
}
