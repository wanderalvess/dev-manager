import type { DatabaseConnectionConfig } from '../../../shared/types';
import { describeSeconds, queryTimeoutSeconds } from '../../../shared/dbQueryTimeout';
import { usesSsh } from '../../../shared/sshTunnel';
import { SshTunnelError } from './sshErrors';
import { getListeningPid } from '../../utils/network';

/**
 * Quando a falha de autenticação ocorre contra um host loopback, verifica se a porta já
 * está ocupada por outro processo local — sintoma de um túnel SSH (-L) que não conseguiu
 * abrir o bind e a conexão caiu silenciosamente num serviço local diferente do pretendido.
 */
async function describeLocalPortConflict(config: DatabaseConnectionConfig): Promise<string> {
  const loopbackHosts = ['localhost', '127.0.0.1', '::1'];
  // Com túnel, localhost é o servidor SSH: a porta desta máquina não diz nada
  if (usesSsh(config)) return '';
  if (!loopbackHosts.includes((config.host || '').toLowerCase())) return '';

  const listener = await getListeningPid(config.port);
  if (!listener) return '';

  const expectedProcessNames: Record<DatabaseConnectionConfig['type'], string[]> = {
    postgres: ['postgres'],
    mysql: ['mysqld', 'mysql'],
    oracle: ['oracle', 'tnslsnr']
  };
  const name = listener.processName.toLowerCase();
  const looksLikeExpectedEngine = (expectedProcessNames[config.type] || []).some((keyword) =>
    name.includes(keyword)
  );
  if (looksLikeExpectedEngine) return '';

  return ` Atenção: a porta ${config.port} em ${config.host} já está em uso pelo processo "${listener.processName}" (PID ${listener.pid}) nesta máquina, que não parece ser um ${config.type.toUpperCase()} — confirme que não é outro banco de dados antes de revisar usuário/senha (sintoma comum de túnel SSH -L que não conseguiu abrir a porta local e caiu num serviço já existente ali).`;
}

export async function formatErrorMessage(err: any, config: DatabaseConnectionConfig): Promise<string> {
  if (err instanceof SshTunnelError) return err.message;
  const type = config.type;
  const msg = err?.message || String(err);
  if (!config.password && /password must be a string|NJS-101|ORA-01005|using password: NO/i.test(msg)) {
    return 'Falta a senha do banco nesta conexão. Digite a senha no cadastro: ao trocar o host, a porta ou o servidor SSH, o Hub não reaproveita a que estava salva.';
  }
  if (msg.includes('ORA-01008')) {
    return 'Erro ORA-01008: Nem todas as variáveis foram vinculadas. Preencha os valores de todos os parâmetros (:PARAMETRO) antes de executar a consulta.';
  }
  if (msg.includes('NJS-138')) {
    return 'Erro NJS-138: Este banco de dados Oracle (ex: versão 11g) não é compatível com o Thin Mode padrão. Ative a opção "Modo Thick (Oracle Instant Client)" na conexão e certifique-se de ter o Oracle Instant Client 64-bit instalado.';
  }
  if (msg.includes('DPI-1047')) {
    return 'Erro DPI-1047: Não foi possível carregar a biblioteca Oracle Client de 64 bits (oci.dll). Verifique se o caminho do Instant Client informado está correto e se o Microsoft Visual C++ Redistributable (x64) está instalado.';
  }
  if (msg.includes('DPI-1072')) {
    return 'Erro DPI-1072: Falha ao inicializar o Oracle Client. Verifique se a versão do Instant Client é compatível com a arquitetura (64 bits) e se o Visual C++ Redistributable está instalado.';
  }
  if (msg.includes('ECONNREFUSED')) {
    return `Conexão recusada no servidor ${type.toUpperCase()}. Verifique se o banco de dados está ativo e a porta correta.`;
  }
  if (/NJS-123|DPI-1067|statement timeout|Query (read|inactivity) timeout/i.test(msg)) {
    return [
      `A consulta passou do limite de ${describeSeconds(queryTimeoutSeconds(config))} desta conexão e foi interrompida.`,
      'Como resolver:',
      '1. Se a rede ou a VPN caiu, reconecte e tente de novo: o Hub abre outra conexão.',
      '2. Se a consulta é demorada mesmo, restrinja com um filtro ou aumente o Tempo limite no cadastro da conexão.',
      '3. Para rodar sem limite, use a aba do editor SQL, que tem o botão Cancelar.'
    ].join('\n');
  }
  if (err?.code === 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED') {
    return [
      'O MySQL só aceita a senha deste usuário por uma conexão com SSL, e esta está sem. É o padrão a partir do MySQL 8.',
      'Como resolver:',
      '1. Edite a conexão, marque "Usar SSL/TLS na conexão" e teste de novo.',
      '2. Se o erro passar a dizer que o servidor não aceita SSL, peça a quem administra o banco para ligar o SSL nele.'
    ].join('\n');
  }
  if (/NJS-500|DPI-1080|ORA-03113|ORA-03114|ORA-03135|Connection lost|Connection terminated|terminating connection|in closed state|encountered a connection error/.test(msg)) {
    return `A conexão com o banco caiu. Confira a rede ou a VPN e tente de novo: o Hub abre outra conexão.\nMensagem do banco: ${msg}`;
  }
  if (/ORA-12170|ORA-12535|ORA-12609|NJS-510/.test(msg)) {
    return [
      `O Oracle em ${config.host}:${config.port || 1521} não respondeu a tempo, e o Hub parou de esperar.`,
      'Como resolver:',
      '1. Confira se a máquina do banco está ligada e fora de suspensão, e se a rede ou a VPN está conectada.',
      '2. Se a porta abre e o banco não responde, reinicie o serviço do Oracle e o Listener nesse servidor.',
      '3. No servidor, "lsnrctl status" mostra se o Listener está ativo e conhece o serviço.',
      '4. Se outros programas conectam deste computador, confira o Host e a Porta no cadastro da conexão.'
    ].join('\n');
  }
  if (msg.includes('ORA-28547')) {
    return [
      `O Listener em ${config.host}:${config.port || 1521} respondeu, mas o Oracle não abriu a sessão (ORA-28547). O problema está no servidor do banco, não no usuário nem na senha.`,
      'Como resolver:',
      '1. No servidor, confira se o serviço do Oracle está iniciado e se há memória e disco livres.',
      '2. Reinicie o serviço do Oracle, espere o banco abrir e teste de novo.',
      '3. Se continuar, veja o fim do arquivo alert do banco (alert_<SID>.log): ele diz por que a sessão não abriu.'
    ].join('\n');
  }
  if (msg.includes('ETIMEDOUT') || msg.includes('timeout')) {
    return `Tempo limite esgotado ao tentar conectar ao servidor ${type.toUpperCase()}. Verifique o firewall e o endereço de host.`;
  }
  if (msg.includes('password authentication failed') || msg.includes('Access denied') || msg.includes('ORA-01017')) {
    const hint = await describeLocalPortConflict(config);
    return `Falha de autenticação: Usuário ou senha incorretos para ${type.toUpperCase()}.${hint}`;
  }
  if (msg.includes('ORA-12545') || msg.includes('target host or object does not exist')) {
    const target = config.host ? ` "${config.host}"` : '';
    return [
      `Erro ORA-12545: o Oracle não achou o servidor${target}. O nome do host não existe, não foi resolvido pela rede ou o IP está errado.`,
      'Como resolver:',
      `1. Confira o campo Host da conexão (sem espaço, sem http://, sem a porta junto).`,
      `2. No terminal, teste: ping ${config.host || '<host>'} e, se o nome não resolver, use o IP do servidor no lugar.`,
      '3. Se você escolheu um alias do tnsnames.ora, abra o arquivo e veja se o HOST dele está certo; o Hub usa o host do alias.',
      '4. Fora da rede da empresa, conecte a VPN antes de testar.',
      `5. Confirme a porta (${config.port}) e que o Listener está ativo nesse servidor.`
    ].join('\n');
  }
  if (msg.includes('ORA-12541') || msg.includes('TNS:no listener')) {
    return 'Oracle Listener não encontrado no host e porta especificados (ORA-12541).';
  }
  if (msg.includes('ORA-12514') || msg.includes('TNS:listener does not currently know of service')) {
    return 'Serviço/Banco Oracle não encontrado pelo Listener (ORA-12514). Verifique o Service Name / SID.';
  }
  return msg;
}
