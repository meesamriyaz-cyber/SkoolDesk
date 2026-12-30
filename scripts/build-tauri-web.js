import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DEFAULT_RENDER_API_URL = 'https://campuscare-o3ws.onrender.com';

const apiBaseUrl = (process.env.VITE_API_BASE_URL || DEFAULT_RENDER_API_URL)
  .trim()
  .replace(/\/+$/, '');

if (!/^https?:\/\//i.test(apiBaseUrl)) {
  console.error(`[build-tauri-web] Invalid VITE_API_BASE_URL: "${apiBaseUrl}"`);
  process.exit(1);
}

console.log(`[build-tauri-web] Building desktop frontend for backend: ${apiBaseUrl}`);

const env = {
  ...process.env,
  VITE_API_BASE_URL: apiBaseUrl,
  VITE_ENABLE_AI_CHAT: process.env.VITE_ENABLE_AI_CHAT || 'true',
  VITE_ENABLE_PAYMENTS: process.env.VITE_ENABLE_PAYMENTS || 'true',
  VITE_ENABLE_ACCOUNTING: process.env.VITE_ENABLE_ACCOUNTING || 'true',
  VITE_ENABLE_TRANSPORT: process.env.VITE_ENABLE_TRANSPORT || 'true',
};

const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
const result = spawnSync(process.execPath, [viteBin, 'build'], {
  cwd: rootDir,
  env,
  stdio: 'inherit',
});

if (result.error) {
  console.error('[build-tauri-web] Failed to start Vite build:', result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
