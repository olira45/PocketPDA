export const DECOY_TRAP_PATHS: ReadonlyArray<string> = [
  '/admin',
  '/wp-admin',
  '/.env',
  '/vault-keys',
  '/master-keys',
  '/config.json',
  '/alcatraz',
  '/kaiba-backdoor',
  '/blue-eyes-virus',
  '/passwords.txt',
  '/root-vault-export',
];

export const WEDNESDAY_RABBIT_MESSAGE =
  "Hey, it's me, Wednesday. Do I know you? Of course I don't—yet here you are rattling a back door that isn't yours. Have fun walking down this endless decoy hallway while Pops's real house stays deadbolted.";

export function isDecoyTrapPath(pathname: string): boolean {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  const lower = clean.toLowerCase();
  return (
    lower === '/admin' ||
    lower.startsWith('/admin/') ||
    lower === '/wp-admin' ||
    lower.startsWith('/wp-admin/') ||
    lower === '/.env' ||
    lower.startsWith('/.env.') ||
    lower === '/vault-keys' ||
    lower.startsWith('/vault-keys/') ||
    lower === '/master-keys' ||
    lower.startsWith('/master-keys/') ||
    lower === '/config.json' ||
    lower.startsWith('/config.json/') ||
    lower === '/alcatraz' ||
    lower.startsWith('/alcatraz/') ||
    lower === '/kaiba-backdoor' ||
    lower.startsWith('/kaiba-backdoor/') ||
    lower === '/blue-eyes-virus' ||
    lower === '/passwords.txt' ||
    lower === '/root-vault-export'
  );
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildWednesdayRabbitTrapHtml(pathname: string): string {
  const safePath = escapeHtml(pathname || '/admin');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Wednesday Rabbit Sentinel — Access Denied</title>
  <style>
    :root { color-scheme: dark; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: radial-gradient(circle at top, #1f3329 0%, #0e1713 65%);
      color: #edf2ea;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      padding: 20px;
    }
    .card {
      max-width: 560px;
      width: 100%;
      border: 2px solid #5a8b76;
      border-radius: 24px;
      background: rgba(20, 34, 27, 0.94);
      padding: 26px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
      text-align: center;
    }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      background: rgba(239, 68, 68, 0.16);
      border: 1px solid rgba(248, 113, 113, 0.45);
      color: #fca5a5;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    h1 { margin: 12px 0 10px; font-size: 22px; color: #f6eed9; }
    .quote {
      margin: 0 auto 16px;
      padding: 14px 16px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.12);
      font-size: 14px;
      line-height: 1.55;
      color: #e6ece2;
    }
    .maze {
      text-align: left;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      background: #09110d;
      border: 1px solid #355245;
      border-radius: 14px;
      padding: 12px 14px;
      color: #8fd0b0;
    }
    .maze-row { display: flex; justify-content: space-between; margin-bottom: 6px; }
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">Cyber Judo · Decoy Trap (${safePath})</span>
    <div style="margin: 14px auto 6px; width: 132px; height: 132px;">
      <svg viewBox="0 0 140 140" width="132" height="132" aria-label="Wednesday Cartoon Sentinel Rabbit">
        <ellipse cx="48" cy="34" rx="12" ry="30" transform="rotate(-10 48 34)" fill="#f3ebd8" stroke="#2c1f14" stroke-width="3"/>
        <ellipse cx="48" cy="35" rx="5.5" ry="20" transform="rotate(-10 48 35)" fill="#e89ca0"/>
        <ellipse cx="92" cy="34" rx="12" ry="30" transform="rotate(10 92 34)" fill="#f3ebd8" stroke="#2c1f14" stroke-width="3"/>
        <ellipse cx="92" cy="35" rx="5.5" ry="20" transform="rotate(10 92 35)" fill="#e89ca0"/>
        <circle cx="70" cy="82" r="36" fill="#f3ebd8" stroke="#2c1f14" stroke-width="3"/>
        <circle cx="56" cy="76" r="9.5" fill="#fff" stroke="#2c1f14" stroke-width="2.5"/>
        <circle cx="84" cy="76" r="9.5" fill="#fff" stroke="#2c1f14" stroke-width="2.5"/>
        <line x1="65.5" y1="76" x2="74.5" y2="76" stroke="#2c1f14" stroke-width="2.5"/>
        <circle cx="58" cy="76" r="3.5" fill="#1f3329"/>
        <circle cx="86" cy="76" r="3.5" fill="#1f3329"/>
        <polygon points="70,86 65,91 75,91" fill="#e06c75"/>
        <path d="M58 95 Q70 105 82 95" fill="none" stroke="#2c1f14" stroke-width="2.5" stroke-linecap="round"/>
        <rect x="64" y="99" width="5" height="6" rx="1" fill="#fff" stroke="#2c1f14" stroke-width="1.5"/>
        <rect x="71" y="99" width="5" height="6" rx="1" fill="#fff" stroke="#2c1f14" stroke-width="1.5"/>
        <polygon points="70,118 54,111 54,125" fill="#45695a" stroke="#2c1f14" stroke-width="2"/>
        <polygon points="70,118 86,111 86,125" fill="#45695a" stroke="#2c1f14" stroke-width="2"/>
        <circle cx="70" cy="118" r="4" fill="#d8a74a" stroke="#2c1f14" stroke-width="2"/>
      </svg>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0 12px;">
      <div style="background:#090d16;border:1.5px solid #f59e0b;border-radius:10px;padding:8px 4px;">
        <div style="font-size:9px;color:#fbbf24;font-family:monospace;">MON-01</div>
        <div style="font-size:13px;font-weight:900;color:#fef08a;">&ldquo;HI, KAIBA!&rdquo;</div>
      </div>
      <div style="background:#090d16;border:1.5px solid #f59e0b;border-radius:10px;padding:8px 4px;">
        <div style="font-size:9px;color:#fbbf24;font-family:monospace;">MON-02</div>
        <div style="font-size:13px;font-weight:900;color:#fef08a;">&ldquo;HI, KAIBA!&rdquo;</div>
      </div>
      <div style="background:#090d16;border:1.5px solid #f59e0b;border-radius:10px;padding:8px 4px;">
        <div style="font-size:9px;color:#fbbf24;font-family:monospace;">MON-03</div>
        <div style="font-size:13px;font-weight:900;color:#fef08a;">&ldquo;HI, KAIBA!&rdquo;</div>
      </div>
    </div>
    <h1>Wednesday Rabbit Sentinel · &ldquo;Hi, Kaiba!&rdquo;</h1>
    <p class="quote">${WEDNESDAY_RABBIT_MESSAGE}</p>
    <div class="maze">
      <div class="maze-row"><span>Decoy Hallway Door:</span><strong id="door">#1</strong></div>
      <div class="maze-row"><span>Puzzle Matrix Check:</span><strong id="steps">0</strong></div>
      <div class="maze-row"><span>Latest Hallway Lock:</span><strong id="token">initializing…</strong></div>
      <div style="opacity:0.7;font-size:11px;margin-top:6px;">
        Client-side Cyber Judo tarpit active (0 server CPU used after delivery).
      </div>
    </div>
  </main>
  <script>
    (async function wednesdayDecoyHallway() {
      const doorEl = document.getElementById('door');
      const stepsEl = document.getElementById('steps');
      const tokenEl = document.getElementById('token');
      const enc = new TextEncoder();
      let door = 1;
      let steps = 0;
      let seed = 'wednesday-rabbit-sentinel-' + location.pathname;

      async function solveDecoyStep(input) {
        let acc = 0;
        for (let i = 1; i <= 18000; i++) {
          acc = (acc + ((i * 2654435761) ^ (door * 97)) % 999983) >>> 0;
        }
        if (window.crypto && crypto.subtle) {
          const buf = await crypto.subtle.digest('SHA-256', enc.encode(input + ':' + acc));
          const hex = Array.from(new Uint8Array(buf)).slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
          return hex;
        }
        return acc.toString(16);
      }

      while (true) {
        seed = await solveDecoyStep(seed);
        steps += 1;
        if (steps % 12 === 0) door += 1;
        if (doorEl) doorEl.textContent = '#' + door + ' (Locked)';
        if (stepsEl) stepsEl.textContent = String(steps);
        if (tokenEl) tokenEl.textContent = seed;
        await new Promise(r => setTimeout(r, 0));
      }
    })();
  </script>
</body>
</html>`;
}

export function buildWednesdayRabbitResponse(pathname: string): Response {
  return new Response(buildWednesdayRabbitTrapHtml(pathname), {
    status: 403,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Wednesday-Sentinel': 'cyber-judo-rabbit',
    },
  });
}
