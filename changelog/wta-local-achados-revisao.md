### Corrigido
- **Instalação do WTA sem telas** (Ambiente WinThor → Local): o banco é conferido antes de baixar os 420 MB do instalador, e não depois.
- **Instalação do WTA sem telas**: se já existe um JDK do WinThor que não é o Java 8, o Hub avisa e não instala, em vez de deixar o WTA falhar na subida.
- **Instalação do WTA sem telas**: o endereço do WTA também é acertado em banco identificado por SID. Quando o ajuste falha, o resultado mostra o motivo e o que trocar, sem reiniciar o serviço à toa.
- **Ambiente WinThor → Local**: uma falha do PowerShell ao ler os serviços aparece como erro, e não mais como "nenhum serviço instalado". A tela também atualiza mais rápido quando o banco do WSH está fora.
- **Conexão Oracle por SID**: não conectava em nenhuma tela do Hub (erro NJS-515). Agora conecta.
- **Ambiente WinThor → Local**: o Hub dizia que o banco do WSH não respondia mesmo com ele no ar, quando o próprio WSH tinha regravado o `dbConfig.properties`.

### Segurança
- **Ambiente WinThor → Local**: usuário e senha embutidos na URL do banco do WSH podiam aparecer na tela quando o WSH tinha regravado o arquivo. Agora são sempre descartados.
