import { exportDownloadFile } from './pda-db';
import type { ResolvedSubjectCenter } from './learning-hub';
import type { EducationStageMeta, PdaNote } from './pda-db';

export interface OfflineFlashcardItem {
  deck?: string;
  front: string;
  back: string;
}

export function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeJsonForInlineScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

const SHARED_OFFLINE_CSS = `
  :root { --bg: #f6f4ec; --card: #ffffff; --ink: #243933; --muted: #5b6d65; --accent: #45695a; --line: #dcd7c5; }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #15201b; --card: #1d2b25; --ink: #e8e6da; --muted: #a6b4ab; --accent: #74a690; --line: rgba(255,255,255,0.14); }
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--ink); line-height: 1.55; padding: 20px 16px 48px; }
  main { max-width: 820px; margin: 0 auto; display: grid; gap: 16px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 18px 20px; }
  h1, h2, h3 { font-family: Georgia, "Times New Roman", serif; margin: 0 0 6px; line-height: 1.25; }
  h1 { font-size: 1.7rem; }
  h2 { font-size: 1.15rem; margin-bottom: 10px; }
  .eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--accent); margin-bottom: 4px; }
  .muted { color: var(--muted); font-size: 0.9rem; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
  .chip { font-size: 12px; font-weight: 600; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--line); background: rgba(69,105,90,0.08); }
  .grid2 { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
  .subcard { border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; }
  ul { margin: 6px 0 0; padding-left: 18px; }
  li { margin-bottom: 6px; }
  a { color: var(--accent); font-weight: 600; text-decoration: none; }
  a:hover { text-decoration: underline; }
  .btn { cursor: pointer; border: 1px solid var(--line); background: var(--accent); color: #fff; font-weight: 700; font-size: 13px; padding: 8px 14px; border-radius: 999px; }
  .btn.ghost { background: transparent; color: var(--ink); }
  .footer { text-align: center; font-size: 12px; color: var(--muted); padding-top: 8px; }
  @media print { body { background: #fff; color: #000; padding: 0; } .no-print { display: none !important; } .card { break-inside: avoid; } }
`;

export function buildLearningHubOfflineHtml(params: {
  subject: ResolvedSubjectCenter;
  stageMeta: EducationStageMeta;
  notes?: PdaNote[];
  generatedAt?: string;
}): string {
  const { subject, stageMeta, notes = [], generatedAt = new Date().toLocaleDateString() } = params;
  const titleText = `${subject.title} — ${stageMeta.label} Study Packet`;

  const topicsHtml = subject.topics
    .map(t => `<span class="chip">${escapeHtml(t)}</span>`)
    .join('');

  const cardsHtml = subject.offlineCards.length
    ? `<section class="card">
        <h2>Core Offline Reference Cards</h2>
        <div class="grid2">
          ${subject.offlineCards
            .map(
              c => `<div class="subcard">
                <h3>${escapeHtml(c.term)}</h3>
                <p style="margin:4px 0 6px;font-size:0.9rem;">${escapeHtml(c.summary)}</p>
                <p class="muted" style="margin:0;font-size:0.82rem;"><em>Example: ${escapeHtml(c.example)}</em></p>
              </div>`
            )
            .join('')}
        </div>
      </section>`
    : '';

  const promptsHtml = subject.prompts
    .map(p => `<li>${escapeHtml(p)}</li>`)
    .join('');

  const resourcesHtml = subject.resources
    .map(
      r => `<div class="subcard">
        <a href="${escapeHtml(r.url)}" target="_blank" rel="noreferrer">${escapeHtml(r.title)}</a>
        <span class="chip" style="margin-left:6px;">${escapeHtml(r.provider)}</span>
        <p class="muted" style="margin:4px 0 0;font-size:0.85rem;">${escapeHtml(r.summary)}</p>
      </div>`
    )
    .join('');

  const notesHtml = notes.length
    ? `<section class="card">
        <h2>Included Study Notes (${notes.length})</h2>
        <div class="grid2">
          ${notes
            .slice(0, 16)
            .map(
              n => `<div class="subcard">
                <h3>${escapeHtml(n.title)}</h3>
                <p style="margin:4px 0 0;font-size:0.88rem;white-space:pre-wrap;">${escapeHtml(n.body || '')}</p>
              </div>`
            )
            .join('')}
        </div>
      </section>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(titleText)}</title>
  <style>${SHARED_OFFLINE_CSS}</style>
</head>
<body>
  <main>
    <header class="card">
      <div class="eyebrow">Pocket PDA · Portable 100% Offline Study Packet · ${escapeHtml(stageMeta.label)}</div>
      <h1>${escapeHtml(subject.title)}</h1>
      <p class="muted" style="margin:4px 0 10px;">${escapeHtml(subject.tagline)}</p>
      <p style="margin:0;">${escapeHtml(subject.starterGuide)}</p>
      <div class="chips">${topicsHtml}</div>
    </header>

    ${cardsHtml}

    <section class="card">
      <h2>Practice Drills &amp; Self-Check Questions</h2>
      <ul>${promptsHtml}</ul>
    </section>

    ${notesHtml}

    <section class="card">
      <h2>Curated Free Open Educational Resources (${escapeHtml(stageMeta.shortLabel)})</h2>
      <div class="grid2">${resourcesHtml}</div>
    </section>

    <footer class="footer">
      Generated offline by Pocket PDA on ${escapeHtml(generatedAt)} · Opens on any device with zero internet or trackers.
    </footer>
  </main>
</body>
</html>`;
}

export function buildFlashcardsOfflineHtml(params: {
  deckTitle: string;
  stageLabel?: string;
  cards: OfflineFlashcardItem[];
}): string {
  const { deckTitle, stageLabel = 'Study Deck', cards } = params;
  const safeDeck = cards.map(c => ({
    deck: c.deck || deckTitle,
    front: c.front,
    back: c.back,
  }));
  const embeddedJson = safeJsonForInlineScript(safeDeck);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(deckTitle)} — Offline Flashcards</title>
  <style>
    ${SHARED_OFFLINE_CSS}
    .stage-card { min-height: 210px; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; cursor: pointer; }
    .controls { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 12px; }
  </style>
</head>
<body>
  <main>
    <header class="card">
      <div class="eyebrow">Pocket PDA · Offline Interactive Flashcards · ${escapeHtml(stageLabel)}</div>
      <h1>${escapeHtml(deckTitle)}</h1>
      <p class="muted" id="counter">Card 1 of ${safeDeck.length}</p>
    </header>

    <section class="card stage-card" id="cardBox" tabindex="0" role="button" aria-label="Flip flashcard">
      <div class="eyebrow" id="sideLabel">Prompt</div>
      <h2 id="cardText" style="font-size:1.35rem;max-width:620px;white-space:pre-wrap;"></h2>
      <p class="muted" style="margin-top:12px;font-size:0.82rem;">Tap card or press Space to flip · Use Left/Right arrows to step</p>
    </section>

    <div class="controls no-print">
      <button type="button" class="btn ghost" id="prevBtn">&larr; Previous</button>
      <button type="button" class="btn" id="flipBtn">Flip Card (Space)</button>
      <button type="button" class="btn ghost" id="nextBtn">Next &rarr;</button>
    </div>

    <footer class="footer">
      Self-contained 100% offline study deck · Works on any Chromebook, phone, or computer.
    </footer>
  </main>
  <script>
    (function () {
      var cards = ${embeddedJson};
      var idx = 0;
      var flipped = false;
      var counter = document.getElementById('counter');
      var sideLabel = document.getElementById('sideLabel');
      var cardText = document.getElementById('cardText');
      function render() {
        if (!cards.length) {
          counter.textContent = 'No cards in deck.';
          sideLabel.textContent = '';
          cardText.textContent = 'Add cards in Pocket PDA Academic Studio to export.';
          return;
        }
        var c = cards[idx];
        counter.textContent = 'Card ' + (idx + 1) + ' of ' + cards.length + (c.deck ? ' · ' + c.deck : '');
        sideLabel.textContent = flipped ? 'Answer' : 'Prompt';
        cardText.textContent = flipped ? c.back : c.front;
      }
      function flip() { flipped = !flipped; render(); }
      function step(d) { if (!cards.length) return; idx = (idx + d + cards.length) % cards.length; flipped = false; render(); }
      document.getElementById('cardBox').addEventListener('click', flip);
      document.getElementById('flipBtn').addEventListener('click', flip);
      document.getElementById('prevBtn').addEventListener('click', function () { step(-1); });
      document.getElementById('nextBtn').addEventListener('click', function () { step(1); });
      window.addEventListener('keydown', function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
        if (e.key === 'ArrowRight') step(1);
        if (e.key === 'ArrowLeft') step(-1);
      });
      render();
    })();
  </script>
</body>
</html>`;
}

export interface OfflineHtmlSection {
  heading: string;
  body: string;
  bullets?: string[];
  codeBlock?: string;
}

export function buildDocumentOfflineHtml(params: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  badgeText?: string;
  sections: OfflineHtmlSection[];
  footerNote?: string;
}): string {
  const { eyebrow, title, subtitle = '', badgeText = '', sections, footerNote = 'Exported from Pocket PDA · 100% Offline Standalone Handout' } = params;
  const secHtml = sections.map(s => `<section class="card"><h2>${escapeHtml(s.heading)}</h2>${s.body ? `<p style="white-space:pre-wrap;margin:6px 0;">${escapeHtml(s.body)}</p>` : ''}${s.codeBlock ? `<pre style="background:rgba(0,0,0,0.06);padding:12px;border-radius:10px;overflow-x:auto;font-family:monospace;font-size:0.95rem;">${escapeHtml(s.codeBlock)}</pre>` : ''}${s.bullets?.length ? `<ul>${s.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}</section>`).join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — Pocket PDA</title>
  <style>${SHARED_OFFLINE_CSS}</style>
</head>
<body>
  <main>
    <header class="card">
      <div class="eyebrow">${escapeHtml(eyebrow)}</div>
      <h1>${escapeHtml(title)}</h1>
      ${subtitle ? `<p class="muted">${escapeHtml(subtitle)}</p>` : ''}
      ${badgeText ? `<div class="chips"><span class="chip">${escapeHtml(badgeText)}</span></div>` : ''}
      <div class="chips no-print" style="margin-top:12px;">
        <button type="button" class="btn" onclick="window.print()">Print / Save PDF</button>
      </div>
    </header>
    ${secHtml}
    <footer class="footer">${escapeHtml(footerNote)}</footer>
  </main>
</body>
</html>`;
}

export function downloadOfflineHtmlFile(filename: string, html: string): void {
  const safeName = filename.endsWith('.html') ? filename : `${filename}.html`;
  exportDownloadFile(safeName, 'text/html;charset=utf-8', html);
}
