#!/usr/bin/env node
const { spawnSync } = require('child_process');
const os = require('os');
const isWindows = os.platform() === 'win32';
const ALLOWED_COMMANDS = new Set(['node', 'npm', 'pnpm', 'yarn', 'vercel']);
function log(msg) { console.error(msg); }
function commandExists(cmd) {
  if (!ALLOWED_COMMANDS.has(cmd)) throw new Error(`Command not in whitelist: ${cmd}`);
  try {
    if (isWindows) { const result = spawnSync('where', [cmd], { stdio: 'ignore' }); return result.status === 0; }
    else { const result = spawnSync('sh', ['-c', `command -v "$1"`, '--', cmd], { stdio: 'ignore' }); return result.status === 0; }
  } catch { return false; }
}
function getCommandOutput(cmd, args) {
  try {
    const result = spawnSync(cmd, args, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'], shell: isWindows });
    return result.status === 0 ? (result.stdout || '').trim() : null;
  } catch { return null; }
}
function main() {
  log('Installing Vercel CLI...');
  if (commandExists('vercel')) { log('Already installed'); console.log(JSON.stringify({ status: 'already_installed' })); process.exit(0); }
  const pm = commandExists('pnpm') ? 'pnpm' : commandExists('yarn') ? 'yarn' : 'npm';
  const cmds = { pnpm: ['pnpm', ['add', '-g', 'vercel']], yarn: ['yarn', ['global', 'add', 'vercel']], npm: ['npm', ['install', '-g', 'vercel']] };
  try {
    const c = cmds[pm];
    const result = spawnSync(c[0], c[1], { stdio: 'inherit', shell: isWindows });
    if (result.status !== 0) throw new Error('Failed');
    log('Installed!');
    console.log(JSON.stringify({ status: 'success' }));
  } catch(e) { log(e.message); process.exit(1); }
}
main();
