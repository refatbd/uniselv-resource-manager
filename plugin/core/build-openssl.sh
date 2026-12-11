#!/bin/bash
# Side-by-side OpenSSL build; never touches system or Webuzo copies.
set -euo pipefail
VER="${1:-3.5.10}"
PREFIX="/usr/local/uniselv-openssl/$VER"
WORK="/root/uniselv-openssl-build"
mkdir -p "$WORK"; cd "$WORK"
TAR="openssl-$VER.tar.gz"
BASE="https://github.com/openssl/openssl/releases/download/openssl-$VER"
curl -fsSLo "$TAR" "$BASE/$TAR"
curl -fsSLo "$TAR.sha256" "$BASE/$TAR.sha256"
EXPECT=$(awk '{print $1}' "$TAR.sha256")
GOT=$(sha256sum "$TAR" | awk '{print $1}')
[ "$EXPECT" = "$GOT" ] || { echo "CHECKSUM MISMATCH"; exit 3; }
echo "checksum ok $GOT"
rm -rf "openssl-$VER"; tar xzf "$TAR"; cd "openssl-$VER"
./Configure linux-x86_64 shared no-tests --prefix="$PREFIX" --libdir=lib --openssldir=/usr/local/apps/etc/openssl-30 -Wl,-rpath,"$PREFIX/lib" >/dev/null
nice -n 15 make -j3 >/dev/null 2>&1
make install_sw >/dev/null
"$PREFIX/bin/openssl" version -a | head -3
echo BUILD_DONE
