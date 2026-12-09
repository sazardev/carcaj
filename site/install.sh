#!/usr/bin/env sh
# Installs the latest Carcaj release on Linux.
# Usage: curl -fsSL https://carcaj.sazardev.stream/install.sh | sh
set -eu

REPO="${CARCAJ_REPO:-sazardev/carcaj}"
INSTALL_DIR="${CARCAJ_INSTALL_DIR:-$HOME/.local/bin}"
API="https://api.github.com/repos/$REPO/releases/latest"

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

if command -v dpkg >/dev/null 2>&1; then
    ASSET=$(printf '%s' "$RELEASE" | grep -o "https[^\"]*${ARCH}\.deb" | head -1)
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

case "$ASSET" in
    *.deb)
        FILE="$TMP/carcaj.deb"
        curl -fL --progress-bar -o "$FILE" "$ASSET"
        if [ "$(id -u)" -eq 0 ]; then
            dpkg -i "$FILE" || apt-get -f install -y
        elif command -v sudo >/dev/null 2>&1; then
            sudo dpkg -i "$FILE" || sudo apt-get -f install -y
        else
            echo "carcaj: paquete descargado en $FILE; instálalo con tu gestor" >&2
            exit 0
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
