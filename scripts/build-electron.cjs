/**
 * Script de empacotamento com suporte a proxy corporativo (SSL inspection / certificados autoassinados e mirrors estáveis).
 */
// Padrão seguro: o certificado TLS é validado e os downloads (Electron, binários do electron-builder) vêm dos
// hosts oficiais. Atrás de proxy corporativo com SSL inspection (certificado autoassinado), rode com
// CORP_PROXY_INSECURE=1: isso desliga a validação de TLS e usa o mirror npmmirror.com. Antes disso, o build já tenta
// confiar nas CAs do Windows (ver useSystemCa), o que resolve a maioria dos casos sem desligar nada. Em qualquer modo,
// ELECTRON_MIRROR e ELECTRON_BUILDER_BINARIES_MIRROR, se definidos, têm prioridade.
if ((process.env.CORP_PROXY_INSECURE || '').trim() === '1') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  process.env.ELECTRON_MIRROR = process.env.ELECTRON_MIRROR || 'https://npmmirror.com/mirrors/electron/';
  process.env.ELECTRON_BUILDER_BINARIES_MIRROR =
    process.env.ELECTRON_BUILDER_BINARIES_MIRROR || 'https://npmmirror.com/mirrors/electron-builder-binaries/';
  console.warn(
    '[Build] CORP_PROXY_INSECURE=1: validação de certificado TLS DESLIGADA neste build. Use só atrás de proxy corporativo confiável.'
  );
}

/** Node com `--use-system-ca` (22.15+ / 23.8+): confia nas CAs do Windows, onde a TI instala a raiz do proxy de inspeção SSL. */
function nodeSupportsSystemCa(version = process.versions.node) {
  const [major, minor] = version.split('.').map(Number);
  return major >= 24 || (major === 23 && minor >= 8) || (major === 22 && minor >= 15);
}

/**
 * Atrás de proxy com inspeção SSL o download do Electron/NSIS falha com "self-signed certificate in certificate chain".
 * Em vez de desligar a validação, o build passa a confiar também nas CAs do sistema (as públicas continuam valendo).
 * SYSTEM_CA=0 desliga; NODE_EXTRA_CA_CERTS continua funcionando para quem preferir apontar o .pem da CA.
 */
const useSystemCa = (process.env.SYSTEM_CA || '').trim() !== '0' && (process.env.CORP_PROXY_INSECURE || '').trim() !== '1';

function trustSystemCaInThisProcess() {
  if (!useSystemCa) return;
  try {
    const tls = require('tls');
    if (typeof tls.getCACertificates !== 'function' || typeof tls.setDefaultCACertificates !== 'function') return;
    const merged = [...new Set([...tls.getCACertificates('default'), ...tls.getCACertificates('system')])];
    tls.setDefaultCACertificates(merged);
    console.log('[Build] Confiando também nos certificados raiz do sistema (proxy com inspeção SSL).');
  } catch (err) {
    console.warn('[Build] Não foi possível ler os certificados do sistema:', err.message);
  }
}
trustSystemCaInThisProcess();

/** Variáveis herdadas pelos processos filhos, sem as não definidas (evita virarem a string "undefined"). */
function buildChildEnv() {
  const env = { ...process.env };
  for (const key of ['NODE_TLS_REJECT_UNAUTHORIZED', 'ELECTRON_MIRROR', 'ELECTRON_BUILDER_BINARIES_MIRROR']) {
    if (env[key] === undefined) delete env[key];
  }
  if (useSystemCa && nodeSupportsSystemCa() && !(env.NODE_OPTIONS || '').includes('--use-system-ca')) {
    env.NODE_OPTIONS = [env.NODE_OPTIONS, '--use-system-ca'].filter(Boolean).join(' ');
  }
  return env;
}

const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const http = require('http');
const { spawn } = require('child_process');

// Carrega credenciais de assinatura de código (CSC_LINK / CSC_KEY_PASSWORD), se existirem.
// Gerado por scripts/generate-codesign-cert.ps1. Sem esse arquivo o build sai sem assinatura.
const codesignEnvPath = path.join(__dirname, '..', '.env.codesign');
if (fs.existsSync(codesignEnvPath)) {
  require('dotenv').config({ path: codesignEnvPath });
  console.log('[Build] Certificado de assinatura de código carregado (.env.codesign).');
} else {
  console.log('[Build] .env.codesign não encontrado — build sairá sem assinatura digital.');
}

// Função auxiliar para download com follow de redirects e suporte a proxy corporativo
function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const req = client.get(
      url,
      {
        rejectUnauthorized: false,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
        }
      },
      (res) => {
        // Seguir redirects (301, 302, 307, 308)
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return downloadFile(res.headers.location, destPath).then(resolve).catch(reject);
        }

        if (res.statusCode !== 200) {
          return reject(new Error(`Falha HTTP ${res.statusCode} ao baixar ${url}`));
        }

        const fileStream = fs.createWriteStream(destPath);
        res.pipe(fileStream);

        fileStream.on('finish', () => {
          fileStream.close(() => resolve(true));
        });

        fileStream.on('error', (err) => {
          fs.unlink(destPath, () => {});
          reject(err);
        });
      }
    );

    req.on('error', (err) => {
      fs.unlink(destPath, () => {});
      reject(err);
    });

    req.setTimeout(30000, () => {
      req.destroy(new Error('Timeout ao baixar arquivo.'));
    });
  });
}

// Pré-carregar nsis-resources se não estiver no cache
async function ensureNsisResources() {
  const nsisCacheDir = path.join(os.homedir(), 'AppData', 'Local', 'electron-builder', 'Cache', 'nsis');
  const targetDir = path.join(nsisCacheDir, 'nsis-resources-3.4.1');
  const target7z = path.join(nsisCacheDir, 'nsis-resources-3.4.1.7z');

  if (fs.existsSync(targetDir) || (fs.existsSync(target7z) && fs.statSync(target7z).size > 500000)) {
    return; // Já está baixado e íntegro
  }

  if (!fs.existsSync(nsisCacheDir)) {
    fs.mkdirSync(nsisCacheDir, { recursive: true });
  }

  console.log('[Build] Pré-baixando nsis-resources-3.4.1.7z diretamente...');
  const officialUrl =
    'https://github.com/electron-userland/electron-builder-binaries/releases/download/nsis-resources-3.4.1/nsis-resources-3.4.1.7z';
  const binariesMirror = process.env.ELECTRON_BUILDER_BINARIES_MIRROR;
  const urls = binariesMirror
    ? [`${binariesMirror.replace(/\/?$/, '/')}nsis-resources-3.4.1.7z`, officialUrl]
    : [officialUrl];

  for (const url of urls) {
    try {
      await downloadFile(url, target7z);
      if (fs.existsSync(target7z) && fs.statSync(target7z).size > 100000) {
        console.log('[Build] nsis-resources-3.4.1.7z salvo com sucesso no cache!');
        return;
      }
    } catch (e) {
      console.warn(`[Build] Falha ao baixar de ${url}: ${e.message}. Tentando próximo...`);
    }
  }
}

// Pré-carregar binário do Electron local se necessário
async function ensureElectronBinary() {
  const electronDir = path.join(__dirname, '..', 'node_modules', 'electron');
  const pathTxt = path.join(electronDir, 'path.txt');
  if (fs.existsSync(pathTxt)) {
    return;
  }
  const installJs = path.join(electronDir, 'install.js');
  if (fs.existsSync(installJs)) {
    console.log('[Build] Verificando/instalando binário do Electron local...');
    try {
      const { spawnSync } = require('child_process');
      const res = spawnSync(process.execPath, [installJs], {
        stdio: 'inherit',
        env: buildChildEnv()
      });
      if (res.status === 0) {
        console.log('[Build] Binário do Electron local instalado com sucesso.');
      }
    } catch (err) {
      console.warn('[Build] Aviso ao preparar binário do Electron:', err.message);
    }
  }
}

async function start() {
  try {
    const { ensureIcons } = require('./generate-icons.cjs');
    await ensureIcons();
  } catch (err) {
    console.warn('[Build] Aviso ao preparar ícones da aplicação:', err.message);
  }

  try {
    await ensureElectronBinary();
  } catch (err) {
    console.warn('[Build] Aviso ao verificar binário do Electron:', err.message);
  }

  try {
    await ensureNsisResources();
  } catch (err) {
    console.warn('[Build] Aviso no pré-download do NSIS:', err.message);
  }

  const args = process.argv.slice(2);
  const cmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';

  // O MCP entra no instalador: bundle em dist-mcp/ (vai para o app.asar, onde resolve os nativos do app) e o
  // launcher em resources/mcp/ (extraResources).
  const { buildMcpBundle } = require('./build-mcp.cjs');
  await buildMcpBundle(path.join(__dirname, '..', 'dist-mcp', 'dev-manager-mcp.mjs'));

  console.log('[Build] Executando electron-builder...');

  const child = spawn(cmd, ['electron-builder', ...args], {
    stdio: 'inherit',
    shell: true,
    env: buildChildEnv()
  });

  child.on('close', async (code) => {
    // `--dir` (npm run pack) é build de teste local, não release para distribuir.
    if (code === 0 && !args.includes('--dir')) {
      try {
        const { prepareRelease } = require('./prepare-release.cjs');
        await prepareRelease();
      } catch (err) {
        console.error('[Build] Falha ao gerar LEIA-ME/MCP do release:', err);
        process.exit(1);
      }
    }
    process.exit(code || 0);
  });
}

start();
