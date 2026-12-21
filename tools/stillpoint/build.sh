#!/bin/sh
# Builds assets/stillpoint/chain.wasm from the Stillpoint firmware sources.
#
#   sh tools/stillpoint/build.sh [path/to/stillpoint]   (default ../stillpoint)
#
# Needs a C compiler that targets wasm32-wasi; `pip install ziglang` is enough.
# The firmware files are compiled unchanged. The only flag that touches one is
# -Drf_tracker_step=lab_tracker_step on app.c, so lab_api.c can copy the
# detections on their way to the tracker (see lab_api.c).
set -eu
SITE=$(cd "$(dirname "$0")/../.." && pwd)
SP=$(cd "${1:-$SITE/../stillpoint}" && pwd)
SRC="$SP/firmware/src"
OUT="$SITE/assets/stillpoint"
CC=${CC:-"python3 -m ziglang cc"}
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

CFLAGS="-target wasm32-wasi -O2 -std=c11 -Wall -Wextra -Werror -I$SP/firmware/include -I$SRC"
for f in rf_fft dsp tracker nn decision features_pack; do
  $CC $CFLAGS -c "$SRC/$f.c" -o "$TMP/$f.o"
done
$CC $CFLAGS -Drf_tracker_step=lab_tracker_step -c "$SRC/app.c" -o "$TMP/app.o"
$CC $CFLAGS -c "$SITE/tools/stillpoint/lab_api.c" -o "$TMP/lab_api.o"
mkdir -p "$OUT"
$CC -target wasm32-wasi -O2 -mexec-model=reactor -s \
  -Wl,--strip-all -Wl,-z,stack-size=262144 \
  "$TMP"/*.o -o "$OUT/chain.wasm"

COMMIT=$(git -C "$SP" rev-parse --short HEAD)
DIRTY=$(git -C "$SP" status --porcelain -- firmware | wc -l)
SHA=$(sha256sum "$OUT/chain.wasm" | cut -c1-64)
BYTES=$(wc -c < "$OUT/chain.wasm")
cat > "$OUT/build.json" <<JSON
{
  "stillpoint_commit": "$COMMIT",
  "firmware_dirty": $([ "$DIRTY" -eq 0 ] && echo false || echo true),
  "sources": ["rf_fft.c", "dsp.c", "tracker.c", "nn.c", "decision.c", "features_pack.c", "app.c"],
  "wasm_bytes": $BYTES,
  "wasm_sha256": "$SHA"
}
JSON
echo "chain.wasm: $BYTES bytes, stillpoint $COMMIT"
