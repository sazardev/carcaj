#!/usr/bin/env sh
# Installs the latest Carcaj release and its system dependencies on Linux.
# Usage: curl -fsSL https://carcaj.sazardev.stream/install.sh | sh
set -eu

REPO="${CARCAJ_REPO:-sazardev/carcaj}"
INSTALL_DIR="${CARCAJ_INSTALL_DIR:-$HOME/.local/bin}"
API="https://api.github.com/repos/$REPO/releases/latest"
SUDO=""
if [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1; then
    SUDO="sudo"
fi

command -v curl >/dev/null 2>&1 || {
    echo "carcaj: curl is required" >&2
    exit 1
}

RELEASE=$(curl -fsSL "$API") || {
    echo "carcaj: no release found for $REPO" >&2
    exit 1
}

case "$(uname -m)" in
    x86_64 | amd64) ARCH="amd64" ;;
    aarch64 | arm64) ARCH="aarch64" ;;
    *)
        echo "carcaj: unsupported architecture $(uname -m)" >&2
        exit 1
        ;;
esac

# Desktop runtime libraries required by the Tauri webview.
install_dependencies() {
    if command -v apt-get >/dev/null 2>&1; then
        $SUDO apt-get update -y >/dev/null
        $SUDO apt-get install -y libwebkit2gtk-4.1-0 libgtk-3-0 librsvg2-2 libayatana-appindicator3-1
    elif command -v dnf >/dev/null 2>&1; then
        $SUDO dnf install -y webkit2gtk4.1 gtk3 librsvg2 libappindicator-gtk3
    elif command -v zypper >/dev/null 2>&1; then
        $SUDO zypper --non-interactive install libwebkit2gtk-4_1-0 gtk3 librsvg-2-2 libappindicator3-1
    elif command -v pacman >/dev/null 2>&1; then
        $SUDO pacman -S --needed --noconfirm webkit2gtk-4.1 gtk3 librsvg libayatana-appindicator
    else
        echo "carcaj: no conocido gestor de paquetes; instala webkit2gtk-4.1, gtk3 y librsvg" >&2
    fi
}

# Prefer the native package when the distro can resolve dependencies.
if command -v apt-get >/dev/null 2>&1; then
    ASSET=$(printf '%s' "$RELEASE" | grep -o "https[^\"]*${ARCH}\.deb" | head -1)
elif command -v dnf >/dev/null 2>&1 || command -v zypper >/dev/null 2>&1; then
    ASSET=$(printf '%s' "$RELEASE" | grep -o "https[^\"]*${ARCH}\.rpm" | head -1)
else
    ASSET=$(printf '%s' "$RELEASE" | grep -o "https[^\"]*${ARCH}\.AppImage" | head -1)
fi

if [ -z "$ASSET" ]; then
    echo "carcaj: no Linux package for $ARCH in the latest release" >&2
    exit 1
fi
if [ "${CARCAJ_DRY_RUN:-0}" = "1" ]; then
    echo "$ASSET"
    exit 0
fi

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

install_dependencies

case "$ASSET" in
    *.deb)
        FILE="$TMP/carcaj.deb"
        curl -fL --progress-bar -o "$FILE" "$ASSET"
        if command -v apt-get >/dev/null 2>&1; then
            $SUDO apt-get install -y "$FILE"
        else
            $SUDO dpkg -i "$FILE" || $SUDO apt-get -f install -y
        fi
        ;;
    *.rpm)
        FILE="$TMP/carcaj.rpm"
        curl -fL --progress-bar -o "$FILE" "$ASSET"
        if command -v dnf >/dev/null 2>&1; then
            $SUDO dnf install -y "$FILE"
        else
            $SUDO zypper --non-interactive install "$FILE"
        fi
        ;;
    *)
        mkdir -p "$INSTALL_DIR"
        FILE="$INSTALL_DIR/carcaj"
        curl -fL --progress-bar -o "$FILE" "$ASSET"
        chmod +x "$FILE"
        echo "carcaj instalado en $FILE"
        case ":$PATH:" in
            *":$INSTALL_DIR:"*) ;;
            *) echo "Añade $INSTALL_DIR al PATH para ejecutarlo." ;;
        esac
        ;;
esac
