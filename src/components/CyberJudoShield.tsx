// CyberJudoShield.tsx
// 100% Offline Digital Defense: Link/QR Pre-Click Inspector, Passphrase Entropy & Hygiene Checklist

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, KeyRound, Search, ShieldCheck } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';

const HYGIENE_KEY = 'pocket-cyber-judo-hygiene-v1';

const TRACKER_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
  'igshid',
];

export const CyberJudoShield: React.FC = () => {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const [urlInput, setUrlInput] = useState('');
  const [passInput, setPassInput] = useState('');
  const [copiedClean, setCopiedClean] = useState(false);

  const [hygiene, setHygiene] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(HYGIENE_KEY);
      if (raw) return JSON.parse(raw) as Record<string, boolean>;
    } catch {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(HYGIENE_KEY, JSON.stringify(hygiene));
    } catch {}
  }, [hygiene]);

  const copy = (en: string, es: string, fr: string) =>
    lang === 'es' ? es : lang === 'fr' ? fr : en;

  const linkReport = useMemo(() => {
    const raw = urlInput.trim();
    if (!raw) return null;

    const warnings: string[] = [];
    const lower = raw.toLowerCase();

    if (/^(javascript|data|vbscript):/i.test(lower)) {
      warnings.push('Dangerous executable link scheme detected (javascript:/data:). Never open.');
      return { level: 'danger' as const, warnings, cleanedUrl: '' };
    }

    let parsed: URL | null = null;
    try {
      parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      warnings.push('Malformed URL syntax — inspect carefully before trusting.');
      return { level: 'warn' as const, warnings, cleanedUrl: '' };
    }

    if (parsed.protocol === 'http:') {
      warnings.push('Unencrypted HTTP link (traffic visible on public Wi-Fi).');
    }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(parsed.hostname)) {
      warnings.push('Raw IP address host instead of a real domain name (common phishing sign).');
    }
    if (parsed.hostname.includes('xn--')) {
      warnings.push('Punycode (xn--) domain detected — possible lookalike character spoofing.');
    }
    if (parsed.hostname.split('.').length >= 4) {
      warnings.push('Deeply nested subdomain chain — check the rightmost real root domain.');
    }
    if (/(paypa1|micros0ft|g00gle|app1e|amaz0n|verify-account|urgent-login)/i.test(raw)) {
      warnings.push('Common brand-lookalike or phishing urgency pattern spotted.');
    }
    if (parsed.username || parsed.password) {
      warnings.push('Embedded credentials (@) inside URL — classic domain-masking trick.');
    }

    const cleaned = new URL(parsed.toString());
    let strippedTrackers = 0;
    TRACKER_PARAMS.forEach(param => {
      if (cleaned.searchParams.has(param)) {
        cleaned.searchParams.delete(param);
        strippedTrackers += 1;
      }
    });

    if (strippedTrackers > 0) {
      warnings.push(`Stripped ${strippedTrackers} tracking parameter(s) (utm/fbclid/gclid).`);
    }

    const level =
      warnings.some(w => w.includes('Punycode') || w.includes('Raw IP') || w.includes('lookalike') || w.includes('@'))
        ? ('danger' as const)
        : warnings.length > 0
        ? ('warn' as const)
        : ('safe' as const);

    return { level, warnings, cleanedUrl: cleaned.toString() };
  }, [urlInput]);

  const entropy = useMemo(() => {
    if (!passInput) return null;
    let pool = 0;
    if (/[a-z]/.test(passInput)) pool += 26;
    if (/[A-Z]/.test(passInput)) pool += 26;
    if (/[0-9]/.test(passInput)) pool += 10;
    if (/[^A-Za-z0-9]/.test(passInput)) pool += 32;
    const bits = Math.round(passInput.length * Math.log2(Math.max(pool, 1)));
    const label =
      bits >= 80
        ? copy('Strong Fortress', 'Fuerte', 'Très Robuste')
        : bits >= 55
        ? copy('Moderate (Add 1 more word)', 'Moderada', 'Correct')
        : copy('Weak (Use 4+ random words)', 'Débil', 'Faible');
    return { bits, label };
  }, [passInput, lang]);

  const checklist = [
    { id: '2fa', label: copy('2FA enabled on primary email & school account', '2FA activo en correo principal', '2FA activée sur l’e-mail') },
    { id: 'ark', label: copy('Recent USB-C Ark snapshot saved offline', 'Copia USB-C Ark guardada offline', 'Sauvegarde USB-C Ark à jour') },
    { id: 'pin', label: copy('Device auto-lock & strong screen PIN enabled', 'Bloqueo de pantalla y PIN activos', 'Verrouillage écran activé') },
    { id: 'qr', label: copy('Preview QR/short links before tapping login', 'Revisar enlaces QR antes de abrir', 'Vérifier les liens QR avant clic') },
  ];

  const cardBg = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8]'
    : 'border-[#d6d0bd] bg-white text-[#263e37]';

  return (
    <div className={`space-y-3 rounded-2xl border p-4 ${cardBg}`}>
      <div className="flex items-center gap-2 border-b border-current/10 pb-2">
        <ShieldCheck size={18} className="text-[#45695a] dark:text-[#8fd0b0]" />
        <div>
          <h3 className="text-sm font-black">
            {copy('Cyber Judo Shield · Offline Defense', 'Escudo Cyber Judo · Defensa Offline', 'Bouclier Cyber Judo · Hors-Ligne')}
          </h3>
          <p className="text-[11px] opacity-75">
            {copy(
              '100% local link & passphrase inspection — nothing you paste ever leaves this device.',
              'Inspección 100% local — nada sale de tu dispositivo.',
              'Inspection 100% locale — rien ne quitte cet appareil.'
            )}
          </p>
        </div>
      </div>

      {/* 1. Pre-Click Link & QR Inspector */}
      <div className="space-y-2">
        <label className="block text-[11px] font-bold">
          <Search size={12} className="mr-1 inline" />
          {copy('Pre-Click Link / QR Payload Inspector', 'Inspector de Enlaces / QR', 'Inspecteur de Liens / QR')}
        </label>
        <input
          type="text"
          value={urlInput}
          onChange={e => {
            setUrlInput(e.target.value);
            setCopiedClean(false);
          }}
          placeholder="Paste any suspicious URL or QR link here..."
          className={`w-full rounded-xl border px-3 py-2 font-mono text-xs outline-none ${inputCls}`}
        />

        {linkReport && (
          <div
            className={`space-y-1.5 rounded-xl border p-2.5 text-xs ${
              linkReport.level === 'danger'
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                : linkReport.level === 'warn'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            {linkReport.warnings.length === 0 ? (
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 size={14} /> No obvious red flags detected locally.
              </div>
            ) : (
              linkReport.warnings.map(w => (
                <div key={w} className="flex items-start gap-1.5 font-medium">
                  <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                  <span>{w}</span>
                </div>
              ))
            )}
            {linkReport.cleanedUrl && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(linkReport.cleanedUrl).catch(() => {});
                  setCopiedClean(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-current/25 bg-white/60 px-2.5 py-1 text-[11px] font-bold dark:bg-black/25"
              >
                <Copy size={11} /> {copiedClean ? 'Copied Clean URL ✓' : 'Copy Tracker-Free URL'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* 2. Offline Passphrase Entropy */}
      <div className="space-y-1.5 border-t border-current/10 pt-2.5">
        <label className="block text-[11px] font-bold">
          <KeyRound size={12} className="mr-1 inline" />
          {copy('Local Passphrase Strength Meter', 'Medidor de Contraseña Local', 'Force du Mot de Passe')}
        </label>
        <input
          type="password"
          value={passInput}
          onChange={e => setPassInput(e.target.value)}
          placeholder="Test a passphrase locally (never saved)..."
          className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
        />
        {entropy && (
          <p className="text-[11px] font-semibold opacity-85">
            ~{entropy.bits} bits · <strong>{entropy.label}</strong>
          </p>
        )}
      </div>

      {/* 2b. Live Server Perimeter Traps (Cloudflare Worker) */}
      <div className="space-y-1.5 border-t border-current/10 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold">
            {copy(
              'Live Server Perimeter Traps · Wednesday Rabbit Sentinel',
              'Trampas Activas en Servidor · Conejo Sentinel',
              'Pièges Serveur Actifs · Sentinelle Lapin Wednesday'
            )}
          </p>
          <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#36594d] dark:text-[#98d4b7]">
            6 Doors Armed
          </span>
        </div>
        <p className="text-[11px] opacity-80">
          {copy(
            'Anyone probing fake admin or secret key routes on our Cloudflare Worker hits the Wednesday Rabbit decoy hallway maze (burns intruder CPU, <1ms server cost):',
            'Cualquier intruso que pruebe rutas falsas cae en el pasillo infinito del Conejo Wednesday (<1ms en servidor):',
            'Toute intrusion sur ces fausses routes déclenche le labyrinthe client du Lapin Wednesday (<1ms serveur) :'
          )}
        </p>
        <div className="flex flex-wrap gap-1 font-mono text-[10px]">
          {['/admin', '/wp-admin', '/.env', '/vault-keys', '/master-keys', '/config.json'].map(route => (
            <span key={route} className="rounded-md border border-current/20 bg-black/5 px-2 py-0.5 font-bold dark:bg-white/5">
              {route}
            </span>
          ))}
        </div>
      </div>

      {/* 3. Posture Checklist */}
      <div className="space-y-1.5 border-t border-current/10 pt-2.5">
        <p className="text-[11px] font-bold">
          {copy('Cyber Judo Posture', 'Postura Cyber Judo', 'Posture Cyber Judo')} (
          {checklist.filter(c => hygiene[c.id]).length}/{checklist.length})
        </p>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {checklist.map(item => {
            const ok = Boolean(hygiene[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setHygiene(h => ({ ...h, [item.id]: !h[item.id] }))}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] transition ${
                  ok
                    ? 'border-[#45695a] bg-[#45695a]/15 font-semibold'
                    : 'border-current/15 opacity-75 hover:opacity-100'
                }`}
              >
                <CheckCircle2 size={13} className={ok ? 'text-[#45695a]' : 'opacity-35'} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};