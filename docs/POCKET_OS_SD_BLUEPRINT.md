# Pocket OS — Bootable SD-Card Kiosk Blueprint (v4.1.0)

Run **Pocket PDA** completely offline straight off an SD card onto a **15.6" portable monitor** (USB-C DisplayPort or mini-HDMI, 1920x1080) with zero cloud dependency, zero ads, and full local note/library persistence.

---

## 1. What Gets Staged on Your Chromebook
Run once after building:
```bash
npm run build && npm run pocket-os:prep
```
This creates `dist-pocket-os/` containing:
- `www/`: Complete offline Pocket PDA app + 31,102-verse Bible, 40,000+ lexicon, and 6 subject primers (`packs/`).
- `server.mjs`: Zero-dependency local Node.js static server bound strictly to `http://127.0.0.1:4173`.
- `start-pocket-os.sh`: Fullscreen Chromium kiosk launcher (`?kiosk=1`) with persistent user profile (`~/.pocket-os-profile`) so notes, tasks, and library bookmarks survive every reboot.
- `pocket-os.service`: Optional `systemd` service to keep `server.mjs` running in the background.
- `openbox-autostart.txt`: Minimal Openbox session startup commands.

---

## 2. Minimal SD-Card Linux Setup (Debian / Ubuntu Server / Raspberry Pi OS Lite)
1. Flash **Debian Bookworm** or **Raspberry Pi OS Lite (64-bit)** onto your SD card.
2. On first boot (one-time setup while temporarily online), install only the lightweight display stack:
   ```bash
   sudo apt update
   sudo apt install -y --no-install-recommends xserver-xorg x11-xserver-utils openbox chromium nodejs lightdm
   ```
3. Copy `dist-pocket-os/` from your Chromebook/USB drive to `/opt/pocket-os`:
   ```bash
   sudo mkdir -p /opt/pocket-os
   sudo cp -r dist-pocket-os/* /opt/pocket-os/
   sudo chmod +x /opt/pocket-os/start-pocket-os.sh
   ```
4. Enable auto-login to your desktop user in LightDM (`/etc/lightdm/lightdm.conf`) and set Openbox autostart (`~/.config/openbox/autostart`) to:
   ```bash
   xset s off -dpms s noblank
   /opt/pocket-os/start-pocket-os.sh &
   ```
5. Reboot unplugged—your 15.6" portable monitor boots straight into **Pocket PDA Mark IV** fullscreen in under 15 seconds, 100% offline.

---

## 3. 15.6" Portable Monitor & Backup Tips
- **Resolution & Power:** If powering a 15.6" USB-C monitor over a single cable, use a PD power brick (30W+) into the monitor power-in port so brightness stays crisp without brownouts.
- **Display Scaling:** Pocket OS opens at `http://127.0.0.1:4173/?kiosk=1`, activating comfortable 15.6" desktop/kiosk spacing and `Escape` back navigation.
- **Full Emergency Backup:** Keep `npm run ark` and `npm run ark:verify` on your Samsung USB-C drive alongside this SD card image so source code, Git bundle, `.apk`, and offline vaults stay SHA-256 sealed.
