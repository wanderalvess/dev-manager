### Corrigido
- **Ambiente WinThor**: "Abrir o portal do WTA" levava a uma página 404. Agora abre o endereço certo, no ambiente local e no Docker.
- **Ambiente WinThor**: Subir WinThor, no ambiente local, espera o login do WTA responder antes de ligar o WSH. Antes bastava a porta abrir, e o WSH subia cedo demais.
- **Ambiente WinThor**: parar o WTA local espera até 4 minutos antes de dizer que não parou; eram 90 segundos.
