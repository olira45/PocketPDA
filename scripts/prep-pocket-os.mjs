import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const outDir = path.join(root, 'dist-pocket-os');
const wwwDir = path.join(outDir, 'www');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('Error: dist/index.html missing. Run "npm run build" first.');
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(wwwDir, { recursive: true });
fs.cpSync(distDir, wwwDir, { recursive: true });

const serverCode = `import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const www = path.join(dir, 'www');
const port = Number(process.env.POCKET_OS_PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function runSystemCmd(cmd, args) {
  return new Promise(resolve => {
    execFile(cmd, args, { timeout: 6000 }, (err, stdout, stderr) => {
      resolve({ ok: !err, stdout: (stdout || '').trim(), stderr: (stderr || '').trim() });
    });
  });
}

const server = http.createServer(async (req, res) => {
  const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);

  // Localhost-only Kiosk Hardware & Power API
  if (req.method === 'POST' && reqPath === '/api/system/control') {
    const remote = req.socket?.remoteAddress || '';
    if (remote && remote !== '127.0.0.1' && remote !== '::1' && remote !== '::ffff:127.0.0.1') {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Localhost only' }));
      return;
    }
    let body = '';
    for await (const chunk of req) body += chunk;
    let payload = {};
    try { payload = JSON.parse(body || '{}'); } catch {}

    const action = String(payload.action || '');
    let result = { ok: false, message: 'Unknown action' };

    if (action === 'shutdown') {
      result = await runSystemCmd('sudo', ['-n', 'systemctl', 'poweroff']);
    } else if (action === 'reboot') {
      result = await runSystemCmd('sudo', ['-n', 'systemctl', 'reboot']);
    } else if (action === 'wifi-on') {
      result = await runSystemCmd('nmcli', ['radio', 'wifi', 'on']);
    } else if (action === 'wifi-off') {
      result = await runSystemCmd('nmcli', ['radio', 'wifi', 'off']);
    } else if (action === 'brightness') {
      const pct = Math.max(15, Math.min(100, Number(payload.value) || 80));
      result = await runSystemCmd('brightnessctl', ['set', pct + '%']);
      if (!result.ok) {
        const ratio = (pct / 100).toFixed(2);
        result = await runSystemCmd('sh', ['-c', 'xrandr --listmonitors | awk "NR>1{print \\$4}" | xargs -I{} xrandr --output {} --brightness ' + ratio]);
      }
    } else if (action === 'audio-cycle') {
      result = await runSystemCmd('sh', ['-c', 'pactl set-default-sink $(pactl list short sinks | awk "NR==1{print \\$2}")']);
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
    return;
  }

  const safePath = path.normalize(reqPath).replace(/^(\\.\\.[/\\\\])+/, '');
  let target = path.join(www, safePath === '/' ? 'index.html' : safePath);
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    target = path.join(www, 'index.html');
  }
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log('Pocket OS serving offline at http://127.0.0.1:' + port);
});
`;

fs.writeFileSync(path.join(outDir, 'server.mjs'), serverCode, 'utf8');
fs.writeFileSync(
  path.join(outDir, 'start-pocket-os.sh'),
  `#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
PORT="\${POCKET_OS_PORT:-4173}"
PROFILE_DIR="\${HOME}/.pocket-os-profile"
mkdir -p "\${PROFILE_DIR}"

if ! curl -fsS "http://127.0.0.1:\${PORT}/version.json" >/dev/null 2>&1; then
  nohup node "\${DIR}/server.mjs" >/tmp/pocket-os-server.log 2>&1 &
  for _ in $(seq 1 30); do
    if curl -fsS "http://127.0.0.1:\${PORT}/version.json" >/dev/null 2>&1; then break; fi
    sleep 0.2
  done
fi

BROWSER="$(command -v chromium || command -v chromium-browser || command -v google-chrome || true)"
if [ -z "\${BROWSER}" ]; then
  echo "No Chromium binary found. Install chromium and rerun." >&2
  exit 1
fi

exec "\${BROWSER}" \\
  --kiosk \\
  --noerrdialogs \\
  --disable-infobars \\
  --no-first-run \\
  --overscroll-history-navigation=0 \\
  --user-data-dir="\${PROFILE_DIR}" \\
  "http://127.0.0.1:\${PORT}/?kiosk=1"
`,
  { mode: 0o755 }
);
fs.writeFileSync(
  path.join(outDir, 'pocket-os.service'),
  `[Unit]
Description=Pocket OS Offline Web Server
After=local-fs.target

[Service]
Type=simple
WorkingDirectory=/opt/pocket-os
ExecStart=/usr/bin/node /opt/pocket-os/server.mjs
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
`,
  'utf8'
);
fs.writeFileSync(
  path.join(outDir, 'openbox-autostart.txt'),
  `# Place at ~/.config/openbox/autostart
xset s off -dpms s noblank
/opt/pocket-os/start-pocket-os.sh &
`,
  'utf8'
);
console.log('Pocket OS kiosk bundle staged at:', outDir);
