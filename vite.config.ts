import { defineConfig, configDefaults } from 'vitest/config';
import react from '@vitejs/plugin-react';
import electron from 'vite-plugin-electron';
import path from 'path';
import { fileURLToPath } from 'url';

import { createRequire } from 'module';
import { replaceUnsafeInlineWithHashes } from './scripts/csp-inline-hash.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// Garante que os ícones da aplicação existam para o dev server e empacotamento
try {
  const { ensureIcons } = require('./scripts/generate-icons.cjs');
  ensureIcons();
} catch (e) {
  // Ignora se não for possível gerar no carregamento do config
}

export default defineConfig({
  // Versão exibida pela interface antes de o getAppInfo() responder (ver utils/bundledVersion.ts)
  define: { __DEV_MANAGER_VERSION__: JSON.stringify(require('./package.json').version) },
  plugins: [
    react(),
    {
      // Só no build: em desenvolvimento o React Refresh injeta um script embutido que muda a cada versão
      name: 'csp-inline-script-hash',
      apply: 'build',
      transformIndexHtml: { order: 'post', handler: (html) => replaceUnsafeInlineWithHashes(html) }
    },
    electron([
      {
        entry: 'src/main/index.ts',
        vite: {
          // Destino dos chamados (Google Chat): vem do segredo do CI no release e nunca do código. Vazio = só feedback local.
          define: { __SUPPORT_CHAT_WEBHOOK_URL__: JSON.stringify(process.env.SUPPORT_CHAT_WEBHOOK_URL || '') },
          build: {
            outDir: 'dist-electron/main',
            minify: false,
            rollupOptions: {
              // Dependências nativas e drivers de banco — devem ficar como
              // require() em tempo de execução, nunca inlineadas pelo bundler.
              external: [
                'oracledb',
                'pg',
                'mysql2',
                'ssh2',
                'fastembed',
                'onnxruntime-node',
                /^@anush008\/tokenizers/,
                /\.node$/
              ]
            },
            rolldownOptions: {
              external: [
                'oracledb',
                'pg',
                'mysql2',
                'ssh2',
                'fastembed',
                'onnxruntime-node',
                /^@anush008\/tokenizers/,
                /\.node$/
              ]
            }
          }
        }
      },
      {
        entry: 'src/preload/index.ts',
        onstart(options) {
          options.reload();
        },
        vite: {
          build: {
            outDir: 'dist-electron/preload',
            minify: false,
            lib: {
              formats: ['cjs'],
              fileName: () => 'index.cjs'
            },
            rolldownOptions: {
              external: ['electron'],
              output: {
                format: 'cjs',
                entryFileNames: '[name].cjs',
                exports: 'none',
                codeSplitting: false
              }
            }
          }
        }
      }
    ])
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src/renderer/src'),
      '@shared': path.resolve(__dirname, 'src/shared'),
      // O pacote só exporta 'monaco-editor' inteiro; o alias permite importar só o necessário (ver monacoEntry.ts)
      '@monaco': path.resolve(__dirname, 'node_modules/monaco-editor/esm/vs')
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  },
  test: {
    // Cópias de trabalho de outras sessões (.claude/worktrees) têm os próprios testes e não fazem parte desta suíte
    exclude: [...configDefaults.exclude, '.claude/**'],
    // Nenhum teste pode ler ou gravar o config.json real da máquina
    setupFiles: ['./src/testDataDir.ts']
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      },
      '/ws': {
        target: 'ws://localhost:3000',
        ws: true
      }
    }
  }
});
