import React from 'react';
import type { FaqItem } from '../helpData';

const C: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <code className="font-mono text-primary font-bold">{children}</code>
);
const B: React.FC<{ children: React.ReactNode }> = ({ children }) => <strong className="text-foreground">{children}</strong>;

/** Ajuda da área "Serviços (801)" do Catálogo de Rotinas. */
export function getRoutine801Faq(): FaqItem[] {
  return [
    {
      id: 'routine-801-services',
      question: 'Como atualizar os serviços do WTA (rotina 801) e o que acontece com as dependências?',
      category: 'Rotinas',
      tags: ['801', 'rotina 801', 'servicos', 'serviços', 'karaf', 'wta', 'feature', 'dependencias', 'atualizar servico', 'homologacao', 'winthor-core'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Em <B>Rotinas</B>, abra a aba <B>Serviços (801)</B>. Ela tem três listas: <B>Para atualizar</B>, <B>Em dia</B> e <B>Disponíveis</B>. Cada
            serviço é uma linha; as outras versões ficam no detalhe, à direita.
          </p>
          <ol className="list-decimal pl-4 space-y-1.5">
            <li>Escolha a versão. O Hub sugere a liberada mais nova; sem liberada, sugere a de homologação e avisa.</li>
            <li>
              Clique em <B>Atualizar</B> ou <B>Instalar</B>. O Hub lê o <C>features.xml</C> da versão e mostra o plano: o que já atende, o que vai junto e o
              que impede a instalação.
            </li>
            <li>Confirme o endereço do WTA e as versões. Só depois disso algo é enviado.</li>
            <li>No fim, o Hub consulta o WTA de novo. Se a versão não mudou, o serviço continua pendente.</li>
          </ol>
          <p>
            <B>&quot;Não conferida&quot;</B> quer dizer que o Hub não conseguiu ler o que a versão exige. Não significa que está tudo certo, por isso pede uma
            confirmação própria. <B>&quot;Nenhuma declarada&quot;</B> vale só para o que está escrito no XML.
          </p>
          <p>
            <B>Atenção:</B> isso altera o Karaf do WTA e o Hub não desfaz a instalação.
          </p>
        </div>
      )
    },
    {
      id: 'routine-801-connection-troubleshooting',
      question: 'Os Serviços (801) não carregam ou a instalação falha. O que conferir?',
      category: 'Rotinas',
      tags: ['801', 'rotina 801', 'wta', 'catalogo', '8889', 'localhost', '127.0.0.1', 'karaf', 'servidor', 'instalacao', 'conexão', 'no matching features', 'em dia', '8101'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <ul className="list-disc pl-4 space-y-1.5">
            <li>
              <B>Endereço do WTA:</B> a 801 usa o endereço das Configurações. Na engrenagem acima da lista dá para testar e usar outro só aqui; enquanto ele
              valer, a tela avisa e oferece <B>Voltar ao padrão</B>. No Windows, <C>localhost</C> pode ir para o IPv6 enquanto o Karaf escuta no IPv4; o Hub
              tenta <C>127.0.0.1</C> sozinho.
            </li>
            <li>
              <B>Bundle do catálogo:</B> a lista vem de <C>/winthor/ferramenta/servidor/v1</C>, então o <B>ferramenta-servidor</B> precisa estar ativo no Karaf.
            </li>
            <li>
              <B>&quot;Em dia&quot; vazia:</B> essa lista e a conferência das dependências leem o console do Karaf (SSH). Sem ele, as outras duas listas
              funcionam. Confira o acesso em Configurações.
            </li>
            <li>
              <B>Por onde instala:</B> o padrão é a <B>API do WTA</B>. No detalhe do serviço dá para trocar pelo <B>Console Karaf</B>, que mostra o log dos comandos.
            </li>
            <li>
              <B>&quot;No matching features&quot;:</B> o Karaf não conhece o repositório daquela versão. Pelo Console Karaf o Hub registra antes de instalar; no
              detalhe do serviço também dá para só registrar.
            </li>
            <li>
              <B>Versão que não está na lista:</B> use <B>Versão fora da lista</B>, no rodapé. Nesse caso o Hub não confere as dependências.
            </li>
          </ul>
        </div>
      )
    }
  ];
}
