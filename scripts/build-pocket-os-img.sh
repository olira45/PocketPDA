#!/usr/bin/env bash
set -euo pipefail

# Builds a bootable 4 GB Debian Bookworm (amd64) SD-card / USB image
# preloaded with Pocket OS Kiosk Mode (/opt/pocket-os).
# Usage: sudo ./scripts/build-pocket-os-img.sh [output.img]

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STAGED_DIR="${ROOT_DIR}/dist-pocket-os"
OUT_IMG="${1:-${ROOT_DIR}/latest-drop/pocket-os-amd64.img}"
MNT_DIR="/tmp/pocket-os-rootfs-$$"
IMG_SIZE_MB=4096

if [ "$(id -u)" -ne 0 ]; then
  echo "Run with sudo: sudo $0 [output.img]" >&2
  exit 1
fi

for tool in debootstrap parted losetup mkfs.ext4; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "Missing required host tool: $tool (install via: sudo apt install -y debootstrap parted dosfstools)" >&2
    exit 1
  fi
done

if [ ! -f "${STAGED_DIR}/www/index.html" ]; then
  echo "Staging Pocket OS bundle first..."
  su - "${SUDO_USER:-$USER}" -c "cd '${ROOT_DIR}' && npm run build && npm run pocket-os:prep"
fi

mkdir -p "$(dirname "${OUT_IMG}")" "${MNT_DIR}"
rm -f "${OUT_IMG}"

echo "[1/5] Creating ${IMG_SIZE_MB} MB sparse disk image at ${OUT_IMG}..."
truncate -s "${IMG_SIZE_MB}M" "${OUT_IMG}"
parted -s "${OUT_IMG}" mklabel msdos
parted -s "${OUT_IMG}" mkpart primary ext4 1MiB 100%
parted -s "${OUT_IMG}" set 1 boot on

LOOP_DEV="$(losetup --find --show --partscan "${OUT_IMG}")"
cleanup() {
  umount -lf "${MNT_DIR}/dev/pts" 2>/dev/null || true
  umount -lf "${MNT_DIR}/dev" 2>/dev/null || true
  umount -lf "${MNT_DIR}/proc" 2>/dev/null || true
  umount -lf "${MNT_DIR}/sys" 2>/dev/null || true
  umount -lf "${MNT_DIR}" 2>/dev/null || true
  losetup -d "${LOOP_DEV}" 2>/dev/null || true
  rmdir "${MNT_DIR}" 2>/dev/null || true
}
trap cleanup EXIT

PART_DEV="${LOOP_DEV}p1"
mkfs.ext4 -F -L POCKET_OS "${PART_DEV}"
mount "${PART_DEV}" "${MNT_DIR}"

echo "[2/5] Bootstrapping Debian Bookworm minimal rootfs..."
debootstrap --arch=amd64 bookworm "${MNT_DIR}" http://deb.debian.org/debian

mount --bind /dev "${MNT_DIR}/dev"
mount --bind /dev/pts "${MNT_DIR}/dev/pts"
mount -t proc proc "${MNT_DIR}/proc"
mount -t sysfs sys "${MNT_DIR}/sys"

echo "[3/5] Installing kernel, GRUB, X11, Openbox, Chromium, and Node.js inside chroot..."
cat <<'CHROOT_EOF' > "${MNT_DIR}/tmp/setup.sh"
#!/usr/bin/env bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends \
  linux-image-amd64 grub-pc systemd-sysv network-manager \
  xserver-xorg x11-xserver-utils openbox chromium nodejs lightdm \
  pulseaudio pulseaudio-utils brightnessctl curl sudo ca-certificates

useradd -m -s /bin/bash -G audio,video,netdev pocket || true
echo "pocket:pocket" | chpasswd
echo "pocket ALL=(ALL) NOPASSWD: /bin/systemctl poweroff, /bin/systemctl reboot" > /etc/sudoers.d/pocket-kiosk
chmod 0440 /etc/sudoers.d/pocket-kiosk

mkdir -p /etc/lightdm/lightdm.conf.d
cat <<'LDM' > /etc/lightdm/lightdm.conf.d/50-pocket-autologin.conf
[Seat:*]
autologin-user=pocket
autologin-user-timeout=0
user-session=openbox
LDM

mkdir -p /home/pocket/.config/openbox
cat <<'OB' > /home/pocket/.config/openbox/autostart
xset s off -dpms s noblank
/opt/pocket-os/start-pocket-os.sh &
OB
chown -R pocket:pocket /home/pocket/.config
CHROOT_EOF

chmod +x "${MNT_DIR}/tmp/setup.sh"
chroot "${MNT_DIR}" /tmp/setup.sh
rm -f "${MNT_DIR}/tmp/setup.sh"

echo "[4/5] Installing /opt/pocket-os bundle and GRUB bootloader..."
mkdir -p "${MNT_DIR}/opt/pocket-os"
cp -r "${STAGED_DIR}/"* "${MNT_DIR}/opt/pocket-os/"
chmod +x "${MNT_DIR}/opt/pocket-os/start-pocket-os.sh"
cp "${MNT_DIR}/opt/pocket-os/pocket-os.service" "${MNT_DIR}/etc/systemd/system/pocket-os.service"
chroot "${MNT_DIR}" systemctl enable pocket-os.service NetworkManager lightdm

UUID="$(blkid -s UUID -o value "${PART_DEV}")"
echo "UUID=${UUID} / ext4 errors=remount-ro 0 1" > "${MNT_DIR}/etc/fstab"
echo "pocket-os" > "${MNT_DIR}/etc/hostname"
chroot "${MNT_DIR}" grub-install --target=i386-pc "${LOOP_DEV}"
chroot "${MNT_DIR}" update-grub

echo "[5/5] Done! Flash ${OUT_IMG} to any SD card or USB drive with dd or Raspberry Pi Imager."
