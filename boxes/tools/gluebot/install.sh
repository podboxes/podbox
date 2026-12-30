#!/bin/sh
# Installer for gluebot — flat-file agent board, workflow roles, and stdio MCP server.
#
# Usage:
#   curl -fsSL https://boxes.podbox.io/install/gluebot | sh
#   # or straight from GitHub:
#   curl -fsSL https://raw.githubusercontent.com/podboxes/podbox/refs/heads/main/boxes/tools/gluebot/install.sh | sh
#
# Environment variables:
#   GLUEBOT_VERSION      Version to install (default: latest release)
#   GLUEBOT_INSTALL_DIR  Destination directory (default: /usr/local/bin if root, else $HOME/.local/bin)
#   GLUEBOT_REPO         GitHub repo slug (default: podboxes/podbox)

set -eu

REPO="${GLUEBOT_REPO:-podboxes/podbox}"
TAG_PREFIX="gluebot-v"

log() {
    printf '%s\n' "gluebot-install: $*"
}

err() {
    printf '%s\n' "gluebot-install: error: $*" >&2
    exit 1
}

need_cmd() {
    command -v "$1" >/dev/null 2>&1 || err "required command '$1' not found"
}

detect_os() {
    case "$(uname -s)" in
        Linux) printf '%s' "linux" ;;
        Darwin) printf '%s' "darwin" ;;
        *) err "unsupported OS: $(uname -s)" ;;
    esac
}

detect_arch() {
    case "$(uname -m)" in
        x86_64|amd64) printf '%s' "x86_64" ;;
        arm64|aarch64) printf '%s' "arm64" ;;
        *) err "unsupported architecture: $(uname -m)" ;;
    esac
}

sha256_file() {
    file="$1"
    if command -v sha256sum >/dev/null 2>&1; then
        sha256sum "$file" | awk '{print $1}'
    elif command -v shasum >/dev/null 2>&1; then
        shasum -a 256 "$file" | awk '{print $1}'
    else
        err "neither sha256sum nor shasum found; cannot verify download checksum"
    fi
}

resolve_latest_tag() {
    api_url="https://api.github.com/repos/${REPO}/releases"
    # Find the newest CLI release tag starting with gluebot-v<digit> (ignores gluebot-vscode-v*).
    tag="$(curl -fsSL "$api_url" \
        | grep -o "\"tag_name\":[[:space:]]*\"${TAG_PREFIX}[0-9][^\"]*\"" \
        | head -n 1 \
        | sed -E "s/.*\"(${TAG_PREFIX}[0-9][^\"]*)\".*/\1/")"
    [ -n "$tag" ] || err "could not resolve latest ${TAG_PREFIX}* release from ${REPO}"
    printf '%s' "$tag"
}

main() {
    need_cmd curl
    need_cmd tar

    os="$(detect_os)"
    arch="$(detect_arch)"

    if [ -n "${GLUEBOT_VERSION:-}" ]; then
        ver="${GLUEBOT_VERSION#v}"
        ver="${ver#${TAG_PREFIX}}"
        tag="${TAG_PREFIX}${ver}"
    else
        tag="$(resolve_latest_tag)"
        ver="${tag#${TAG_PREFIX}}"
    fi

    if [ -n "${GLUEBOT_INSTALL_DIR:-}" ]; then
        install_dir="$GLUEBOT_INSTALL_DIR"
    elif [ "$(id -u)" -eq 0 ]; then
        install_dir="/usr/local/bin"
    else
        install_dir="${HOME}/.local/bin"
    fi

    asset="gluebot-${ver}-${os}-${arch}.tar.gz"
    base_url="https://github.com/${REPO}/releases/download/${tag}"

    tmpdir="$(mktemp -d)"
    trap 'rm -rf "$tmpdir"' EXIT INT TERM

    log "downloading ${asset} (${tag})..."
    curl -fsSL "${base_url}/${asset}" -o "${tmpdir}/${asset}" \
        || err "failed to download ${base_url}/${asset}"

    log "verifying checksum..."
    curl -fsSL "${base_url}/SHA256SUMS" -o "${tmpdir}/SHA256SUMS" \
        || err "failed to download ${base_url}/SHA256SUMS"

    expected="$(grep "[[:space:]]${asset}\$" "${tmpdir}/SHA256SUMS" | awk '{print $1}' | head -n 1)"
    [ -n "$expected" ] || err "checksum entry for ${asset} not found in SHA256SUMS"

    actual="$(sha256_file "${tmpdir}/${asset}")"
    [ "$actual" = "$expected" ] || err "checksum mismatch for ${asset} (expected ${expected}, got ${actual})"

    tar -xzf "${tmpdir}/${asset}" -C "$tmpdir"
    [ -f "${tmpdir}/gluebot" ] || err "archive did not contain expected 'gluebot' binary"

    mkdir -p "$install_dir"
    install -m 755 "${tmpdir}/gluebot" "${install_dir}/gluebot"

    log "installed gluebot ${ver} to ${install_dir}/gluebot"

    case ":${PATH}:" in
        *":${install_dir}:"*) ;;
        *)
            log "note: ${install_dir} is not on your PATH."
            log "add it with: export PATH=\"${install_dir}:\$PATH\""
            ;;
    esac
}

main "$@"
