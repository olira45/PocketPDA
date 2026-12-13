// scripts/audit-mountain-gates.mjs — Mark VI Colossal v6.1.2 Hard Gates
// Zero React.lazy | He/Him Persona & Zero Trailing '?' | Liturgy Separation | Zero Everyday Clutter

import fs from 'node:fs';
import path from 'node:path';

function walkFiles(dir, exts) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  let files = [];
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(walkFiles(fullPath, exts));
    } else if (exts.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

export function runBlueLabelHardGates(projectRoot = process.cwd()) {
  const failures = [];
  const codeFiles = walkFiles(path.join(projectRoot, 'src'), /\.(ts|tsx|js|mjs)$/);
  const packFiles = [
    ...walkFiles(path.join(projectRoot, 'public', 'packs'), /\.json$/),
    ...walkFiles(path.join(projectRoot, 'packs'), /\.json$/)
  ];

  // GATE 1: ZERO LAZY BUILDS
  for (const filePath of codeFiles) {
    const relPath = path.relative(projectRoot, filePath);
    const content = fs.readFileSync(filePath, 'utf8');

    if (/\bReact\.lazy|loading\s*=\s*["']lazy["']|\bimport\s*\(\s*\(/.test(content) || /\blazy\s*\(\s*\(\)\s*=>/.test(content)) {
      failures.push(`[GATE 1: ZERO_LAZY] ${relPath} uses React.lazy(). All components must be eagerly imported.`);
    }

    const sanitized = content.replace(/new\s+Worker\s*\(\s*new\s+URL\([^)]*import\.meta\.url[^)]*\)/g, '');
    if (/\bimport\s*\(\s*['"`]/.test(sanitized)) {
      failures.push(`[GATE 1: DYNAMIC_IMPORT] ${relPath} contains dynamic import(). Keep component graph 100% eager.`);
    }
  }

  // GATE 2: PERSONA LOCK, CANONICAL ACRONYM & LITURGY/SOLAR SEPARATION
  const wednesdayFiles = codeFiles.filter((f) =>
    /(wednesday|voice-service|bible-prayer)/i.test(path.basename(f))
  );
  let foundCanonicalEngineeringAcronym = false;

  for (const filePath of wednesdayFiles) {
    const relPath = path.relative(projectRoot, filePath);
    const content = fs.readFileSync(filePath, 'utf8');

    if (content.includes('Work-based Engine, Data Networking, Execution System, Disciplined, and Analysis Yielding')) {
      foundCanonicalEngineeringAcronym = true;
    }

    const personaSlipPattern =
      /\b(wednesday|steward|butler)\b[^.\n]{0,80}\b(she|her|hers|herself)\b|\b(she|her|hers|herself)\b[^.\n]{0,80}\b(wednesday|steward|butler)\b/gi;
    const slip = content.match(personaSlipPattern);
    if (slip) {
      failures.push(`[GATE 2: PERSONA_DRIFT] ${relPath} pairs Wednesday with female pronouns: "${slip[0]}"`);
    }

    const hasLiturgy = /\b(LAUDS|SEXT|VESPERS|COMPLINE)\b/.test(content);
    const hasSolar = /\b(FAJR|DHUHR|ASR|MAGHRIB|ISHA)\b/.test(content);
    if (hasLiturgy && hasSolar) {
      const mixedBlock =
        /\[[^\]]*(LAUDS|VESPERS)[^\]]*(FAJR|MAGHRIB)[^\]]*\]|\[[^\]]*(FAJR|MAGHRIB)[^\]]*(LAUDS|VESPERS)[^\]]*\]/s;
      if (mixedBlock.test(content)) {
        failures.push(`[GATE 2: LITURGY_MIX_VIOLATION] ${relPath} mixes Liturgy of the Hours and Solar Prayer windows.`);
      }
    }

    if (relPath.endsWith('bible-prayer.ts')) {
      if (/\b(pray for us, o saint|intercession of saint|holy Mary pray)\b/i.test(content)) {
        failures.push(`[GATE 4: DIRECT_TO_GOD_VIOLATION] ${relPath} contains non-Direct-to-God invocation.`);
      }
    }
  }

  if (!foundCanonicalEngineeringAcronym) {
    failures.push(
      '[GATE 2: MISSING_ACRONYM] Canonical Commit #039 acronym not found in wednesday-identity.ts or wednesday.ts.'
    );
  }

  for (const packPath of packFiles) {
    const relPath = path.relative(projectRoot, packPath);
    const raw = fs.readFileSync(packPath, 'utf8');
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      failures.push(`[GATE 2: INVALID_JSON] ${relPath} failed JSON parse: ${err.message}`);
      continue;
    }

    const nodes = Array.isArray(parsed) ? parsed : Array.isArray(parsed.nodes) ? parsed.nodes : [];
    for (const node of nodes) {
      if (!node || typeof node !== 'object' || !node.id) continue;
      if (typeof node.guestModeSafe !== 'boolean') {
        failures.push(`[GATE 2: GUEST_FLAG_MISSING] ${relPath} node "${node.id}" must declare boolean guestModeSafe.`);
      }
      const plates = node.tierPlates ? Object.entries(node.tierPlates) : [];
      for (const [tier, plate] of plates) {
        if (!plate || typeof plate !== 'object') continue;
        for (const field of ['directAnswer', 'lewisAnalogy', 'stealthProbeStep', 'spokenCarCap']) {
          const val = plate[field];
          if (typeof val === 'string' && /\?\s*$/.test(val.trim())) {
            failures.push(`[GATE 2: TRAILING_QUESTION] ${relPath} node "${node.id}" (${tier}.${field}) ends with '?'.`);
          }
        }
      }
    }
  }

  // GATE 3: ZERO EVERYDAY CLUTTER
  const everydaySurfaces = [
    'ColossalWebDock.tsx',
    'TabletSplitFrame.tsx',
    'Pda.tsx',
    'CarDeskCockpit.tsx',
    'HouseWelcomeBanner.tsx',
    'KidModeDesk.tsx'
  ];

  for (const filePath of codeFiles) {
    const base = path.basename(filePath);
    if (!everydaySurfaces.includes(base)) continue;
    const relPath = path.relative(projectRoot, filePath);
    const content = fs.readFileSync(filePath, 'utf8');

    if (/\b(DiagnosticsOmnitrixRoom|SystemTelemetryTile|TelemetryDashboard)\b/.test(content)) {
      failures.push(`[GATE 3: ZERO_CLUTTER] ${relPath} mounts Telemetry/Omnitrix outside Settings.`);
    }
    if (base === 'ColossalWebDock.tsx' && /['"`]System Telemetry['"`]/i.test(content)) {
      failures.push(
        `[GATE 3: AIR_TILE_8] ${relPath} still labels Tile 8 as "System Telemetry" instead of "Chapel & Stillness".`
      );
    }
  }

  if (failures.length > 0) {
    console.error('\n❌ MARK VI v6.1.2 MOUNTAIN AUDIT HARD GATES FAILED:');
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }

  console.log(
    `✅ MARK VI v6.1.2 HARD GATES PASSED (${codeFiles.length} src files, ${packFiles.length} pack files) | React.lazy=0 | Persona Locked | Liturgy Pure | Zero Clutter.`
  );
}

if (process.argv[1] && process.argv[1].endsWith('audit-mountain-gates.mjs')) {
  runBlueLabelHardGates();
}
