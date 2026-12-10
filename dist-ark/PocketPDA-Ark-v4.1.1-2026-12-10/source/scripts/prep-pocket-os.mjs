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

fs.writeFileSync(path.join(outDir, 'server.mjs'), "import fs from 'node:fs';\nimport http from 'node:http';\nimport path from 'node:path';\nimport { fileURLToPath } from 'node:url';\n\nconst dir = path.dirname(fileURLToPath(import.meta.url));\nconst www = path.join(dir, 'www');\nconst port = Number(process.env.POCKET_OS_PORT || 4173);\n\nconst MIME = {\n  '.html': 'text/html; charset=utf-8',\n  '.js': 'application/javascript; charset=utf-8',\n  '.mjs': 'application/javascript; charset=utf-8',\n  '.css': 'text/css; charset=utf-8',\n  '.json': 'application/json; charset=utf-8',\n  '.png': 'image/png',\n  '.svg': 'image/svg+xml',\n  '.ico': 'image/x-icon',\n  '.wasm': 'application/wasm',\n  '.woff2': 'font/woff2',\n  '.txt': 'text/plain; charset=utf-8',\n};\n\nconst server = http.createServer((req, res) => {\n  const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);\n  const safePath = path.normalize(reqPath).replace(/^(\\.\\.[/\\\\])+/, '');\n  let target = path.join(www, safePath === '/' ? 'index.html' : safePath);\n  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {\n    target = path.join(www, 'index.html');\n  }\n  const ext = path.extname(target).toLowerCase();\n  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });\n  fs.createReadStream(target).pipe(res);\n});\n\nserver.listen(port, '127.0.0.1', () => {\n  console.log('Pocket OS serving offline at http://127.0.0.1:' + port);\n});\n", 'utf8');
fs.writeFileSync(path.join(outDir, 'start-pocket-os.sh'), "#!/usr/bin/env bash\nset -euo pipefail\nDIR=\"$(cd \"$(dirname \"${BASH_SOURCE[0]}\")\" && pwd)\"\nPORT=\"${POCKET_OS_PORT:-4173}\"\nPROFILE_DIR=\"${HOME}/.pocket-os-profile\"\nmkdir -p \"${PROFILE_DIR}\"\n\nif ! curl -fsS \"http://127.0.0.1:${PORT}/version.json\" >/dev/null 2>&1; then\n  nohup node \"${DIR}/server.mjs\" >/tmp/pocket-os-server.log 2>&1 &\n  for _ in $(seq 1 30); do\n    if curl -fsS \"http://127.0.0.1:${PORT}/version.json\" >/dev/null 2>&1; then break; fi\n    sleep 0.2\n  done\nfi\n\nBROWSER=\"$(command -v chromium || command -v chromium-browser || command -v google-chrome || true)\"\nif [ -z \"${BROWSER}\" ]; then\n  echo \"No Chromium binary found. Install chromium and rerun.\" >&2\n  exit 1\nfi\n\nexec \"${BROWSER}\" \\\n  --kiosk \\\n  --noerrdialogs \\\n  --disable-infobars \\\n  --no-first-run \\\n  --overscroll-history-navigation=0 \\\n  --user-data-dir=\"${PROFILE_DIR}\" \\\n  \"http://127.0.0.1:${PORT}/?kiosk=1\"\n", { mode: 0o755 });
fs.writeFileSync(path.join(outDir, 'pocket-os.service'), "[Unit]\nDescription=Pocket OS Offline Web Server\nAfter=local-fs.target\n\n[Service]\nType=simple\nWorkingDirectory=/opt/pocket-os\nExecStart=/usr/bin/node /opt/pocket-os/server.mjs\nRestart=always\nRestartSec=2\n\n[Install]\nWantedBy=multi-user.target\n", 'utf8');
fs.writeFileSync(path.join(outDir, 'openbox-autostart.txt'), "# Place at ~/.config/openbox/autostart\nxset s off -dpms s noblank\n/opt/pocket-os/start-pocket-os.sh &\n", 'utf8');
console.log('Pocket OS kiosk bundle staged at:', outDir);
