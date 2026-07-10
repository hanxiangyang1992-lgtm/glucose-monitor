#!/usr/bin/env node
const { spawnSync, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const isWindows = os.platform() === 'win32';
const ALLOWED_COMMANDS = new Set(['vercel']);
const LOG_FILE = path.join(__dirname, 'login.log');

function log(msg) { console.error(msg); }
function commandExists(cmd) {
  if (!ALLOWED_COMMANDS.has(cmd)) throw new Error(`Command not in whitelist: ${cmd}`);
  try {
    if (isWindows) { const r = spawnSync('where', [cmd], { stdio: 'ignore' }); return r.status === 0; }
    else { const r = spawnSync('sh', ['-c', `command -v "$1"`, '--', cmd], { stdio: 'ignore' }); return r.status === 0; }
  } catch { return false; }
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  log('Vercel Login');
  if (!commandExists('vercel')) { log('Vercel CLI not installed'); process.exit(1); }

  // Check if already logged in
  try {
    const r = spawnSync('vercel', ['whoami'], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], shell: isWindows });
    const out = (r.stdout || '').trim();
    if (r.status === 0 && out && !out.includes('Error') && !out.includes('not logged in')) {
      log(`Already logged in as: ${out}`);
      console.log(JSON.stringify({ status: 'already_logged_in', user: out }));
      process.exit(0);
    }
  } catch {}

  // Start background login
  const logStream = fs.openSync(LOG_FILE, 'w');
  const child = spawn('vercel', ['login'], { detached: true, stdio: ['ignore', logStream, logStream], shell: isWindows });
  child.unref();
  log(`Login started (PID: ${child.pid})`);

  // Wait for auth URL
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    try {
      if (fs.existsSync(LOG_FILE)) {
        const content = fs.readFileSync(LOG_FILE, 'utf8');
        const match = content.match(/https:\/\/vercel\.com\/oauth\/device\?user_code=[A-Z0-9-]+(?=\s|$)/);
        if (match) {
          log('Auth URL found');
          console.log(JSON.stringify({ status: 'needs_auth', auth_url: match[0], log_file: LOG_FILE }));
          process.exit(0);
        }
      }
    } catch {}
  }
  log('Timeout waiting for auth URL');
  process.exit(1);
}
main();
