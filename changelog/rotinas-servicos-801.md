### Adicionado
- **Rotinas, Serviços (801)**: os serviços do Karaf do WTA agora ficam na tela Rotinas, um por linha, com a versão instalada e a de destino. Antes de instalar, o Hub mostra as dependências que vão junto e bloqueia quando nenhuma versão atende. Depois, consulta o WTA de novo para confirmar se a versão mudou.
- **Rotinas**: botão para conferir o que uma rotina exige do banco sem precisar abri-la.

### Alterado
- **Rotinas**: a tela passa a ter três áreas, Rotinas, Objetos de banco (814) e Serviços (801), com a lista à esquerda e o detalhe à direita. Trocar a versão de uma rotina (CCW, Azure, arquivo ou histórico) fica no detalhe dela. Atalhos abre pelo botão no topo.
- **Karaf & OSGi e Deploy**: o catálogo da 801 agora leva para Rotinas, Serviços (801).
- **Serviços (801)**: a instalação passa a usar a API do WTA por padrão e sempre pede confirmação. O Console Karaf continua como opção.

### Corrigido
- **Serviços (801)**: pelo Console Karaf, o Hub podia registrar o repositório de outra versão do mesmo serviço.
