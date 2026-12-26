import React from 'react';
import type { FaqItem } from '../helpData';

export function getDatabaseSshFaq(category: string, openStudio: React.ReactNode): FaqItem {
  return {
    id: 'database-ssh',
    question: 'Como conectar num banco que só aceita acesso por outro servidor (túnel SSH)?',
    category,
    tags: ['ssh', 'túnel', 'tunnel', 'bastion', 'servidor', 'chave privada', 'ppk', 'putty', 'known_hosts', 'impressão digital', 'conexão', 'banco'],
    answer: (
      <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
        <ol className="list-decimal pl-4 space-y-1.5">
          <li>
            No cadastro da conexão, marque <strong className="text-foreground">Conectar por túnel SSH</strong> e informe servidor, usuário e senha ou chave privada.
          </li>
          <li>
            Em Host e Porta, coloque o endereço do banco <strong className="text-foreground">visto a partir do servidor SSH</strong>. Se o banco está nele, use 127.0.0.1.
          </li>
          <li>
            Clique em <strong className="text-foreground">Testar Conexão</strong>. Na primeira vez o Hub mostra a identificação do servidor: confira com quem o administra e
            confirme. Depois, salve.
          </li>
        </ol>
        <p>
          Se o Hub avisar que a chave do servidor mudou, não confirme sem perguntar: pode ser uma reinstalação, mas também alguém se passando por ele. Chave do PuTTY (.ppk)
          precisa ser exportada no PuTTYgen, em Conversions, Export OpenSSH key.
        </p>
        <p>O túnel vale também para backup e restauração. Oracle RAC não funciona por ele, e a conexão não aparece nos assistentes de instalação do WTA e do WSH.</p>
        {openStudio}
      </div>
    )
  };
}
