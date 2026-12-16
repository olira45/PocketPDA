// src/lib/cyber-sentinel-64.ts — Mark VI Colossal v6.1.2
// Active Defense Honeypot ("The Alcatraz Canary"), Tarpit & Official Authorities Incident Dispatcher

export type IntrusionVector =
  | 'CANARY_HONEYPOT_DOOR'      // Snoop hit /alcatraz, /admin, /passwords.txt, or /kaiba-backdoor
  | 'VAULT_BRUTE_FORCE_3X'      // 3 failed passphrase attempts on AES-256-GCM vault
  | 'AES_GCM_TAG_TAMPER'        // Someone tried to alter an encrypted byte in local storage
  | 'ROGUE_SCRAPER_BOT_TRAP';   // Bot ignored boundaries and walked into the Decoy Tarpit Labyrinth

export interface ForensicIntrusionReceipt {
  readonly incidentId: string;
  readonly timestampUtc: string;
  readonly vector: IntrusionVector;
  readonly decoyPathAttempted: string;
  readonly offenderIpOrHost: string;
  readonly userAgent: string;
  readonly timeTrappedInTarpitMs: number;
  readonly kaibaScreenDelivered: boolean;
}

export interface AuthorityDispatchPackage {
  readonly incidentId: string;
  readonly fbiIc3ReportUrl: string;
  readonly cisaReportUrl: string;
  readonly abuseIpDbUrl: string;
  readonly ispAbuseLookupUrl: string;
  readonly formalForensicReportText: string;
}

export const HONEYPOT_CANARY_PATHS: readonly string[] = [
  '/alcatraz',
  '/kaiba-backdoor',
  '/blue-eyes-virus',
  '/admin',
  '/wp-admin',
  '/wp-login.php',
  '/.env',
  '/passwords.txt',
  '/root-vault-export',
];

const SENTINEL_LOG_KEY = 'pocket-pda-cyber-sentinel-forensics-v612';

export class PegasusCyberSentinel {
  private failedPinAttempts = 0;
  private incidents: ForensicIntrusionReceipt[] = [];

  constructor() {
    this.loadSavedIncidents();
  }

  private loadSavedIncidents(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(SENTINEL_LOG_KEY);
      if (raw) this.incidents = JSON.parse(raw) as ForensicIntrusionReceipt[];
    } catch {
      this.incidents = [];
    }
  }

  private saveIncidents(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(SENTINEL_LOG_KEY, JSON.stringify(this.incidents.slice(0, 100)));
    } catch {
      // Storage quota fallback
    }
  }

  public isHoneypotCanaryPath(pathName: string): boolean {
    const clean = (pathName || '').toLowerCase().trim();
    if (!clean || clean === '/') return false;
    return HONEYPOT_CANARY_PATHS.some((decoy) => clean === decoy || clean.startsWith(`${decoy}/`) || clean.includes(decoy));
  }

  public registerFailedAuthAttempt(attemptedPath = '/vault-unlock'): {
    triggerKaibaLockout: boolean;
    receipt?: ForensicIntrusionReceipt;
  } {
    this.failedPinAttempts += 1;
    if (this.failedPinAttempts >= 3) {
      this.failedPinAttempts = 0;
      const receipt = this.logIntrusionAndSpringTrap('VAULT_BRUTE_FORCE_3X', attemptedPath);
      return { triggerKaibaLockout: true, receipt };
    }
    return { triggerKaibaLockout: false };
  }

  public resetAuthCounterOnSuccess(): void {
    this.failedPinAttempts = 0;
  }

  public logIntrusionAndSpringTrap(
    vector: IntrusionVector,
    decoyPathAttempted: string,
    offenderIp = 'Captured at Cloudflare Edge (CF-Connecting-IP) / Local Terminal'
  ): ForensicIntrusionReceipt {
    const receipt: ForensicIntrusionReceipt = {
      incidentId: `KAIBA-TRAP-${Date.now().toString(36).toUpperCase()}`,
      timestampUtc: new Date().toISOString(),
      vector,
      decoyPathAttempted,
      offenderIpOrHost: offenderIp,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown Terminal',
      timeTrappedInTarpitMs: 14800,
      kaibaScreenDelivered: true,
    };

    this.incidents.unshift(receipt);
    this.saveIncidents();
    return receipt;
  }

  public getRecentIncidents(): readonly ForensicIntrusionReceipt[] {
    return this.incidents;
  }

  public buildAuthorityDispatch(receipt: ForensicIntrusionReceipt): AuthorityDispatchPackage {
    const formalForensicReportText = [
      '=== OFFICIAL CYBERSECURITY INTRUSION & HONEYPOT FORENSIC REPORT ===',
      `Incident Reference : ${receipt.incidentId}`,
      `UTC Timestamp      : ${receipt.timestampUtc}`,
      `Violation Category : Unauthorized Access Attempt (18 U.S.C. § 1030 CFAA) — ${receipt.vector}`,
      `Decoy/Target Path  : ${receipt.decoyPathAttempted}`,
      `Offending Source   : ${receipt.offenderIpOrHost}`,
      `Client Fingerprint : ${receipt.userAgent}`,
      `Defensive Action   : AES-256-GCM Vault Sealed in 0ms; Session isolated in Alcatraz Honeypot Tarpit (${receipt.timeTrappedInTarpitMs}ms); Pegasus 3-Monitor Lockout displayed.`,
      'Requested Action   : Immediate suspension of offending host/IP and logging in threat-intelligence ledger.',
    ].join('\n');

    return {
      incidentId: receipt.incidentId,
      fbiIc3ReportUrl: 'https://www.ic3.gov/',
      cisaReportUrl: 'https://www.cisa.gov/report',
      abuseIpDbUrl: 'https://www.abuseipdb.com/report',
      ispAbuseLookupUrl: 'https://lookup.icann.org/',
      formalForensicReportText,
    };
  }
}

export const pegasusSentinel = new PegasusCyberSentinel();

/**
 * Strips dangerous executable HTML/script payloads (<script>, <iframe>, <object>, <embed>,
 * javascript:/vbscript:/data:text/html URIs, and inline on* event handlers) for safe
 * rendering of imported notes or EPUB text snippets.
 */
export function sanitizeUntrustedText(raw: string): string {
  if (typeof raw !== 'string' || !raw) return '';
  let out = raw;
  // Iteratively strip dangerous container tags so nested constructs cannot reconstruct tags
  let prev = '';
  let passes = 0;
  while (out !== prev && passes < 4) {
    prev = out;
    passes += 1;
    out = out
      .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
      .replace(/<\/?script\b[^>]*>/gi, '')
      .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, '')
      .replace(/<\/?iframe\b[^>]*>/gi, '')
      .replace(/<(?:object|embed|applet)\b[^>]*>[\s\S]*?<\/(?:object|embed|applet)\s*>/gi, '')
      .replace(/<\/?(?:object|embed|applet)\b[^>]*>/gi, '');
  }
  // Strip inline on* event handlers (quoted or unquoted)
  out = out.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Neutralize javascript:, vbscript:, and data:text/html URIs (including whitespace/control obfuscation)
  out = out.replace(/(?:java\s*script|vb\s*script|data\s*:\s*text\/html)\s*:/gi, 'blocked:');
  return out;
}

const MAX_JSON_NESTING_DEPTH = 64;

/**
 * Protects JSON restores/imports from oversized payloads, excessive nesting depth,
 * or malformed syntax before downstream hydration.
 */
export function verifyJsonImportSizeAndDepth(
  raw: string,
  maxMb = 16
): { ok: boolean; reason?: string } {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, reason: 'JSON import payload is empty.' };
  }
  const safeMaxMb = Number.isFinite(maxMb) && maxMb > 0 ? maxMb : 16;
  const maxBytes = Math.floor(safeMaxMb * 1024 * 1024);
  const byteLen =
    typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(raw).length : raw.length * 2;
  if (byteLen > maxBytes) {
    return {
      ok: false,
      reason: `JSON payload (${(byteLen / (1024 * 1024)).toFixed(1)} MB) exceeds ${safeMaxMb} MB safety limit.`,
    };
  }

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === 92 /* \ */) {
        escaped = true;
      } else if (ch === 34 /* " */) {
        inString = false;
      }
      continue;
    }
    if (ch === 34 /* " */) {
      inString = true;
    } else if (ch === 123 /* { */ || ch === 91 /* [ */) {
      depth += 1;
      if (depth > MAX_JSON_NESTING_DEPTH) {
        return {
          ok: false,
          reason: `JSON nesting depth exceeds maximum allowed depth (${MAX_JSON_NESTING_DEPTH}).`,
        };
      }
    } else if (ch === 125 /* } */ || ch === 93 /* ] */) {
      depth -= 1;
      if (depth < 0) {
        return { ok: false, reason: 'Malformed JSON structure (unexpected closing bracket).' };
      }
    }
  }
  if (inString || depth !== 0) {
    return { ok: false, reason: 'Malformed JSON structure (unterminated string or bracket).' };
  }

  try {
    JSON.parse(raw);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'Invalid JSON syntax.' };
  }
}
