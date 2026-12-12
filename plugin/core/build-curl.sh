#!/bin/bash
# Side-by-side modern libcurl build linked against uniselv-openssl; never touches Webuzo curl-7.
set -euo pipefail

VER="${1:-}"
if [ -z "$VER" ]; then
    VER=$(curl -fsSL -H "User-Agent: UniSelv-Resource-Manager/1.0" \
        https://api.github.com/repos/curl/curl/releases/latest \
        | sed -n 's/.*"tag_name": *"curl-\([^"]*\)".*/\1/p' | head -n1 | tr '_' '.')
fi
[ -n "$VER" ] || { echo "COULD NOT RESOLVE LATEST CURL VERSION"; exit 2; }

SSL_PREFIX="${UNISELV_OPENSSL_PREFIX:-/usr/local/uniselv-openssl/current}"
[ -d "$SSL_PREFIX/lib" ] || { echo "MISSING $SSL_PREFIX/lib (build OpenSSL 3.5+ first)"; exit 3; }

PREFIX="/usr/local/uniselv-curl/$VER"
WORK="/root/uniselv-curl-build"
mkdir -p "$WORK"; cd "$WORK"

TAG_UNDERSCORE=$(echo "$VER" | tr '.' '_')
TAR="curl-$VER.tar.gz"
URL="https://github.com/curl/curl/releases/download/curl-$TAG_UNDERSCORE/$TAR"
curl -fsSLo "$TAR" "$URL"

rm -rf "curl-$VER"; tar xzf "$TAR"; cd "curl-$VER"
CPPFLAGS="-I$SSL_PREFIX/include" \
LDFLAGS="-L$SSL_PREFIX/lib -Wl,-rpath,$SSL_PREFIX/lib" \
./configure \
    --prefix="$PREFIX" \
    --libdir="$PREFIX/lib" \
    --with-openssl="$SSL_PREFIX" \
    --with-zlib \
    --without-libpsl \
    --disable-ldap \
    --enable-websockets >/dev/null

nice -n 15 make -j3 >/dev/null 2>&1
make install >/dev/null

ln -sfn "$VER" /usr/local/uniselv-curl/current
"$PREFIX/bin/curl" --version | head -2
echo BUILD_DONE
