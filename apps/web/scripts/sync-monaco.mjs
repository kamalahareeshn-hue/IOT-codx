import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, '..');
const targetDir = path.join(webRoot, 'public', 'monaco', 'vs');
const targetLoader = path.join(targetDir, 'loader.js');

const candidateSources = [
  path.join(webRoot, 'node_modules', 'monaco-editor', 'min', 'vs'),
  path.resolve(webRoot, '..', '..', 'node_modules', 'monaco-editor', 'min', 'vs'),
];

const sourceDir = candidateSources.find((dir) => fs.existsSync(path.join(dir, 'loader.js')));
if (!sourceDir) {
  console.warn('[sync-monaco] monaco-editor/min/vs not found; skipping local copy.');
  process.exit(0);
}

const sourceStat = fs.statSync(path.join(sourceDir, 'loader.js'));
if (fs.existsSync(targetLoader)) {
  const targetStat = fs.statSync(targetLoader);
  if (targetStat.size === sourceStat.size) {
    process.exit(0);
  }
}

fs.mkdirSync(path.dirname(targetDir), { recursive: true });
fs.cpSync(sourceDir, targetDir, { recursive: true, force: true });
console.log(`[sync-monaco] Copied local Monaco assets to ${targetDir}`);
