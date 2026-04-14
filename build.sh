#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_DIR="$SCRIPT_DIR/src"
DIST_DIR="$SCRIPT_DIR/dist"
INPUT="$SRC_DIR/index.html"
OUTPUT="$DIST_DIR/eval-stig-answer.html"

mkdir -p "$DIST_DIR"

echo "Building $OUTPUT..." >&2

> "$OUTPUT"

CSS_PATTERN='<link[[:space:]][^>]*rel="stylesheet"[^>]*href="([^"]+)"'
JS_PATTERN='<script[[:space:]]+src="([^"]+)"'

while IFS= read -r line; do
  if [[ "$line" =~ $CSS_PATTERN ]]; then
    filename="${BASH_REMATCH[1]}"
    filepath="$SRC_DIR/$filename"
    echo "  Inlining CSS: $filename" >&2
    printf '<style>\n' >> "$OUTPUT"
    cat "$filepath" >> "$OUTPUT"
    printf '\n</style>\n' >> "$OUTPUT"
  elif [[ "$line" =~ $JS_PATTERN ]]; then
    filename="${BASH_REMATCH[1]}"
    filepath="$SRC_DIR/$filename"
    echo "  Inlining JS: $filename" >&2
    printf '<script>\n' >> "$OUTPUT"
    cat "$filepath" >> "$OUTPUT"
    printf '\n</script>\n' >> "$OUTPUT"
  else
    printf '%s\n' "$line" >> "$OUTPUT"
  fi
done < "$INPUT"

SIZE=$(wc -c < "$OUTPUT" | tr -d ' ')
echo "Done. Output: $OUTPUT ($SIZE bytes)" >&2
