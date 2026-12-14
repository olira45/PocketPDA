import JSZip from './jszip-shim';
import type {PDADataSnapshot} from '../types/pda';
import {exportContactsToVCard} from './db';
import {formatDateISO} from './seedData';
import {buildAudiMmiVcfGeoCard, auditQnxFat32SdxcManifest} from '../../lib/auto-can-embedded-dossier';
import {loadSavedWaypoints} from './gpsEngine';

export function getCarModeBootUrl(): string {
  if (typeof window === 'undefined') return 'https://localhost:3000/?mode=car';
  const url = new URL(window.location.href);
  url.searchParams.set('mode', 'car');
  url.hash = '';
  return url.toString();
}

export async function buildAudiQ5SdBootKit(
  data: PDADataSnapshot,
): Promise<{filename: string; fileCount: number}> {
  const zip = new JSZip();
  const bootUrl = getCarModeBootUrl();
  const today = formatDateISO(new Date());

  // 1. Raspberry Pi / Linux SD Card Auto-Boot Kiosk Script
  const linuxKioskScript = `#!/usr/bin/env bash
# Meridian OS - 2013 Audi Q5 Car Display Auto-Boot Kiosk Launcher
# Place on Raspberry Pi / Linux SD Card and enable via meridian-kiosk.desktop

export DISPLAY=:0
xset s off || true
xset -dpms || true
xset s noblank || true

APP_URL="${bootUrl}"

# Prefer Chromium in fullscreen kiosk mode (works offline once cached by PWA Service Worker)
if command -v chromium-browser >/dev/null 2>&1; then
  BROWSER="chromium-browser"
elif command -v chromium >/dev/null 2>&1; then
  BROWSER="chromium"
elif command -v google-chrome >/dev/null 2>&1; then
  BROWSER="google-chrome"
else
  echo "Chromium or Chrome is required to launch Meridian OS Car Display."
  exit 1
fi

exec "$BROWSER" \\
  --kiosk \\
  --app="$APP_URL" \\
  --noerrdialogs \\
  --disable-infobars \\
  --disable-session-crashed-bubble \\
  --autoplay-policy=no-user-gesture-required \\
  --overscroll-history-navigation=0 \\
  --check-for-update-interval=31536000 \\
  "$APP_URL"
`;

  // 2. Linux XDG Autostart Desktop Entry (boots straight into Car Mode on power-on)
  const desktopEntry = `[Desktop Entry]
Type=Application
Name=Meridian OS Car Display
Comment=Auto-launch Meridian OS in 2013 Audi Q5 Car Cockpit Mode
Exec=/home/pi/MERIDIAN_OS/launch-car-mode.sh
Terminal=false
X-GNOME-Autostart-enabled=true
`;

  // 3. Windows PC One-Click Car Display Launcher
  const windowsBat = `@echo off
title Meridian OS - Audi Q5 Car Display Launcher
set APP_URL=${bootUrl}
if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%" --start-fullscreen
) else if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%" --start-fullscreen
) else (
  start "" "%APP_URL%"
)
`;

  // 4. Universal Offline HTML SD Launcher (Chromebook / Mac / Android Head Unit / Windows)
  const htmlLauncher = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Launch Meridian OS — Audi Q5 Car Display</title>
    <meta http-equiv="refresh" content="1;url=${bootUrl}" />
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        background: #05070c;
        color: #f8fafc;
        font-family: system-ui, -apple-system, sans-serif;
        text-align: center;
        padding: 24px;
      }
      .card {
        max-width: 460px;
        border: 1px solid #1e293b;
        background: #0d1322;
        border-radius: 16px;
        padding: 28px;
      }
      a {
        display: inline-block;
        margin-top: 16px;
        padding: 12px 20px;
        border-radius: 10px;
        background: #2563eb;
        color: #ffffff;
        text-decoration: none;
        font-weight: 700;
      }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Meridian OS · Car Display</h1>
      <p>Launching directly into 2013 Audi Q5 Cockpit Mode...</p>
      <a href="${bootUrl}">Open Car Display Now</a>
    </div>
  </body>
</html>
`;

  // 5. Audi MMI 3G+ Ready vCard Directory Export
  const vcardContent = exportContactsToVCard(data.contacts);

  // 6. Full Offline HotSync Archive
  const snapshotPayload: PDADataSnapshot = {
    ...data,
    exportedAt: Date.now(),
  };

  // 7. Comprehensive 2013 Audi Q5 Setup Guide
  const readmeText = `======================================================================
MERIDIAN OS — 2013 AUDI Q5 (B8.5) SD CARD BOOT & COCKPIT SETUP GUIDE
Generated: ${today}
Car Display Auto-Boot URL: ${bootUrl}
======================================================================

WHAT IS INSIDE THIS SD CARD PACKAGE
----------------------------------------------------------------------
1. MERIDIAN_OS/launch-car-mode.sh       (Raspberry Pi / Linux kiosk script)
2. MERIDIAN_OS/meridian-kiosk.desktop   (Linux auto-boot entry on ignition)
3. MERIDIAN_OS/Launch-Meridian-Car.bat  (Windows fullscreen launcher)
4. MERIDIAN_OS/Launch-Meridian-Car.html (Universal double-click launcher)
5. AUDI_Q5_MMI/meridian-contacts.vcf    (vCard export for factory Audi MMI)
6. AUDI_Q5_MMI/meridian-backup.meridian.json (Full offline PDA backup)

HOW TO RUN MERIDIAN OS IN YOUR 2013 AUDI Q5 PREMIUM PLUS
----------------------------------------------------------------------
Important hardware note:
The factory 2013 Audi Q5 MMI 3G+ head unit runs a locked QNX firmware
that only reads media (MP3/SD) and vCard (.vcf) files from the dash SD
slot — it cannot execute apps or custom operating systems directly from
an SD card. Below are the 3 real-world ways to run Meridian OS in your
Q5 using this SD card kit:

OPTION A (EASIEST): DROP-IN B8.5 AUDI Q5 ANDROID TOUCHSCREEN (8.8"/10.25")
  1. Install a B8.5 Audi Q5 Linux/Android replacement dash screen
     (retains all factory Audi MMI menus, backup camera & knob controls).
  2. Open Chrome on the dash screen and visit:
     ${bootUrl}
  3. Tap "Install App" (PWA) so Meridian OS caches 100% offline.
  4. Set your Android head unit's "Boot App" to Meridian OS (or open
     Launch-Meridian-Car.html from your SD card).
  5. Every time you start the Q5, Meridian OS opens directly into
     Car Display Mode with offline GPS, cached Weather, and Steward Voice.

OPTION B (DIY SD CARD BOOT): RASPBERRY PI + AUDI Q5 LVDS/HDMI INTERFACE
  1. Connect a Raspberry Pi 4/5 (with a USB GPS receiver) to your
     factory Q5 screen via an Audi B8.5 LVDS-to-HDMI video interface
     (with capacitive touch overlay).
  2. Flash Raspberry Pi OS to your SD card.
  3. Copy the MERIDIAN_OS folder to /home/pi/MERIDIAN_OS/ and run:
       chmod +x /home/pi/MERIDIAN_OS/launch-car-mode.sh
       mkdir -p ~/.config/autostart
       cp /home/pi/MERIDIAN_OS/meridian-kiosk.desktop ~/.config/autostart/
  4. Open the URL once while on Wi-Fi so the offline Service Worker
     caches all assets, then reboot. The Pi will auto-boot straight
     into Meridian Car Display Mode whenever the car turns on.

OPTION C (STOCK FACTORY 2013 AUDI Q5 MMI — ZERO HARDWARE CHANGES)
  1. Copy AUDI_Q5_MMI/meridian-contacts.vcf onto a FAT32 SD card.
  2. Insert the SD card into SD Slot 1 or 2 in your Audi Q5 dash.
  3. On MMI, press TEL -> Directory -> Memory -> Import Contacts -> SD.
  4. Mount your phone or tablet on the dash and open:
     ${bootUrl}
     Pair Bluetooth Audio (A2DP/HFP) so Steward's voice & screen reader
     play directly through your Audi Q5 speakers.

RESTORING YOUR PDA DATA ON ANY DEVICE
----------------------------------------------------------------------
Open Meridian OS -> Sync & Settings -> Restore Archive and select:
  AUDI_Q5_MMI/meridian-backup.meridian.json
`;

  const waypoints = loadSavedWaypoints();
  const geoVcfContent = buildAudiMmiVcfGeoCard(
    waypoints.map((w) => ({name: w.label, lat: w.lat, lng: w.lng, category: w.category})),
  );
  const qnxAuditText = auditQnxFat32SdxcManifest({
    totalFiles: 40,
    maxFilesPerFolder: 40,
    maxDepth: 2,
    maxCoverPx: 500,
    filesystem: 'FAT32',
  })
    .checks.map((c) => `${c.pass ? 'PASS' : 'FAIL'} | ${c.rule}: ${c.value} (Cap: ${c.limit})`)
    .join('\n');

  zip.file('MERIDIAN_OS/launch-car-mode.sh', linuxKioskScript);
  zip.file('MERIDIAN_OS/meridian-kiosk.desktop', desktopEntry);
  zip.file('MERIDIAN_OS/Launch-Meridian-Car.bat', windowsBat);
  zip.file('MERIDIAN_OS/Launch-Meridian-Car.html', htmlLauncher);
  zip.file('AUDI_Q5_MMI/meridian-contacts.vcf', vcardContent);
  zip.file('AUDI_Q5_MMI/meridian-waypoints-geo.vcf', geoVcfContent);
  zip.file('AUDI_Q5_MMI/QNX-FAT32-LIMITS.txt', qnxAuditText);
  zip.file('AUDI_Q5_MMI/meridian-backup.meridian.json', JSON.stringify(snapshotPayload, null, 2));
  zip.file('README_AUDI_Q5_SETUP.txt', readmeText);

  const blob = await zip.generateAsync({type: 'blob'});
  const filename = `meridian-audi-q5-sd-boot-kit-${today}.zip`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return {filename, fileCount: 9};
}
