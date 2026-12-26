import React from 'react';
import type { FaqItem } from '../helpData';

const C: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <code className="font-mono text-primary font-bold">{children}</code>
);
const B: React.FC<{ children: React.ReactNode }> = ({ children }) => <strong className="text-foreground">{children}</strong>;

/** Ajuda da área "Objetos de banco (814)" do Catálogo de Rotinas (objetos de banco que impedem uma rotina de abrir). */
export function getRoutineDependenciesFaq(): FaqItem[] {
  return [
    {
      id: 'routine-814-dependencies',
      question: 'Uma rotina não abre e pede "É necessário atualizar as rotinas abaixo". Como resolvo pelo Hub?',
      category: 'Rotinas',
      tags: ['rotina 814', '814', 'pcinf000', 'atualizar dependencias', 'objetos de banco', 'pkg_dadosbancarios', 'migrations', 'wta', 'banco', 'versao minima'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            A rotina que você abriu exige tabelas, pacotes ou outros objetos de banco numa versão maior do que a instalada. No aviso, <B>Rotina: 814 (WTA)</B>{' '}
            é onde eles são atualizados.
          </p>
          <p>
            <B>Pelo Hub é automático:</B> ao abrir a rotina na tela <B>Rotinas</B> ou na busca rápida (<B>Ctrl+K</B>), o Hub lê o que ela exige (o arquivo <C>.DEP</C>), compara com o
            banco e, se faltar algo, mostra só esses objetos com o botão <B>Atualizar e abrir</B>. Numa rotina recém-instalada, a lista só existe depois que
            o WinThor a abre pela primeira vez: aí a tela aparece alguns segundos depois do aviso dele.
          </p>
          <p>
            Exigências de rotinas antigas (como opções da <C>PCINFTAB</C>) não passam pelo WTA, então o Hub só as lista. Para procurar um objeto à mão:
          </p>
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>
              Em <B>Rotinas</B> (<kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-2xs text-foreground font-bold">Alt+6</kbd>),
              abra a aba <B>Objetos de banco (814)</B>.
            </li>
            <li>
              Digite os nomes da coluna <B>Opção/Objeto de banco</B> do aviso, separados por vírgula (ex.: <C>PKG_DADOSBANCARIOS, PCMOV</C>), e clique em{' '}
              <B>Buscar</B>. Parte do nome também serve; vazio lista tudo.
            </li>
            <li>
              Marque os pendentes e clique em <B>Atualizar</B>. O Hub atualiza um a um e confere se a versão instalada mudou. Depois, abra a
              rotina de novo.
            </li>
          </ol>
          <p>
            <B>Atenção:</B> isso <B>altera o banco do WTA</B> e o Hub não desfaz. Use em homologação ou na sua máquina de desenvolvimento.
          </p>
          <p>
            <B>Se der erro:</B> &quot;WTA recusou a consulta (HTTP 401/403)&quot; quer dizer que o login do WTA em Configurações está errado ou expirou; &quot;WTA
            inacessível&quot; quer dizer que o Karaf/WTA não está no ar (confira a URL do WTA). Se algum objeto falhar, ele continua marcado para tentar de novo.
          </p>
        </div>
      )
    }
  ];
}
