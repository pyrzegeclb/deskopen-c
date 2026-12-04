#!/usr/bin/env bash
set -uo pipefail

: "${VNC_DISPLAY:=:1}"
: "${VNC_PORT:=5901}"
: "${NOVNC_PORT:=6080}"
: "${VNC_WIDTH:=1280}"
: "${VNC_HEIGHT:=800}"
: "${VNC_PASSWORD:=opencode}"

export DISPLAY="$VNC_DISPLAY"
export XAUTHORITY=/root/.Xauthority
export HOME=/root
export XDG_RUNTIME_DIR=/tmp/runtime-root

mkdir -p /root/.vnc /screenshots /var/log "$XDG_RUNTIME_DIR"
chmod 700 "$XDG_RUNTIME_DIR"
touch "$XAUTHORITY"

# TigerVNC reads an obfuscated password file (max 8 chars for VncAuth).
printf '%s' "$VNC_PASSWORD" | vncpasswd -f > /root/.vnc/passwd || printf '%s' "$VNC_PASSWORD" | tigervncpasswd -f > /root/.vnc/passwd
chmod 600 /root/.vnc/passwd

# Remove stale locks/pid files for the selected display.
DISPNUM="${VNC_DISPLAY#:}"
rm -f "/tmp/.X${DISPNUM}-lock" "/tmp/.X11-unix/X${DISPNUM}" /root/.vnc/*.pid 2>/dev/null || true

echo "[desktop] starting TigerVNC on ${VNC_DISPLAY} (rfb port ${VNC_PORT})"
Xtigervnc "$VNC_DISPLAY" \
  -geometry "${VNC_WIDTH}x${VNC_HEIGHT}" \
  -depth 24 \
  -rfbport "$VNC_PORT" \
  -localhost no \
  -SecurityTypes VncAuth \
  -PasswordFile /root/.vnc/passwd \
  -auth "$XAUTHORITY" \
  -AlwaysShared >/var/log/vnc.log 2>&1 &
XVNC_PID=$!

for _ in $(seq 1 80); do
  if xdpyinfo -display "$DISPLAY" >/dev/null 2>&1; then
    break
  fi
  sleep 0.25
done

if ! kill -0 "$XVNC_PID" 2>/dev/null; then
  echo "[desktop] TigerVNC failed to start"
  cat /var/log/vnc.log 2>/dev/null
  exit 1
fi

# Start a session bus and persist the GUI environment for `docker exec` calls.
DBUS_ADDR="$(dbus-daemon --session --fork --print-address 2>/dev/null || true)"
if [ -n "$DBUS_ADDR" ]; then
  export DBUS_SESSION_BUS_ADDRESS="$DBUS_ADDR"
fi
cat > /tmp/desktop.env <<EOF
export DISPLAY=$VNC_DISPLAY
export XAUTHORITY=/root/.Xauthority
export XDG_RUNTIME_DIR=/tmp/runtime-root
export DBUS_SESSION_BUS_ADDRESS='$DBUS_ADDR'
EOF

echo "[desktop] launching XFCE session"
startxfce4 >/var/log/xfce.log 2>&1 &

sleep 1

NOVNC_WEB=/usr/share/novnc
echo "[desktop] noVNC: http://0.0.0.0:${NOVNC_PORT}/vnc.html  |  VNC port: ${VNC_PORT}  |  DISPLAY=${VNC_DISPLAY}"

if command -v websockify >/dev/null 2>&1; then
  exec websockify --web="$NOVNC_WEB" "$NOVNC_PORT" "localhost:${VNC_PORT}"
else
  exec python3 -m websockify --web="$NOVNC_WEB" "$NOVNC_PORT" "localhost:${VNC_PORT}"
fi
