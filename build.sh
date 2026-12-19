#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_DIR="$SCRIPT_DIR/src"
DIST_DIR="$SCRIPT_DIR/dist"
INPUT="$SRC_DIR/index.html"
OUTPUT="$DIST_DIR/eval-stig-answer.html"
CHECKSUM_OUTPUT="$OUTPUT.sha256"

mkdir -p "$DIST_DIR"

TMP_OUTPUT="$(mktemp "$DIST_DIR/.eval-stig-answer.XXXXXX")"
TMP_BODY="$(mktemp "$DIST_DIR/.eval-stig-body.XXXXXX")"
TMP_BLOCK="$(mktemp "$DIST_DIR/.eval-stig-block.XXXXXX")"
cleanup() {
  rm -f "$TMP_OUTPUT" "$TMP_BODY" "$TMP_BLOCK"
}
trap cleanup EXIT

hash_block() {
  openssl dgst -sha256 -binary "$1" | openssl base64 -A
}

echo "Building $OUTPUT..." >&2

CSS_PATTERN='<link[[:space:]][^>]*rel="stylesheet"[^>]*href="([^"]+)"'
JS_PATTERN='<script[[:space:]]+src="([^"]+)"'

STYLE_HASHES=()
SCRIPT_HASHES=()

: > "$TMP_BODY"

while IFS= read -r line || [[ -n "$line" ]]; do
  if [[ "$line" =~ $CSS_PATTERN ]]; then
    filename="${BASH_REMATCH[1]}"
    filepath="$SRC_DIR/$filename"
    if [[ ! -f "$filepath" ]]; then
      echo "Error: missing CSS file: $filepath" >&2
      exit 1
    fi
    echo "  Inlining CSS: $filename" >&2
    {
      printf '\n'
      cat "$filepath"
      printf '\n'
    } > "$TMP_BLOCK"
    STYLE_HASHES+=("'sha256-$(hash_block "$TMP_BLOCK")'")
    {
      printf '<style>'
      cat "$TMP_BLOCK"
      printf '</style>\n'
    } >> "$TMP_BODY"
  elif [[ "$line" =~ $JS_PATTERN ]]; then
    filename="${BASH_REMATCH[1]}"
    filepath="$SRC_DIR/$filename"
    if [[ ! -f "$filepath" ]]; then
      echo "Error: missing JS file: $filepath" >&2
      exit 1
    fi
    echo "  Inlining JS: $filename" >&2
    {
      printf '\n'
      cat "$filepath"
      printf '\n'
    } > "$TMP_BLOCK"
    SCRIPT_HASHES+=("'sha256-$(hash_block "$TMP_BLOCK")'")
    {
      printf '<script>'
      cat "$TMP_BLOCK"
      printf '</script>\n'
    } >> "$TMP_BODY"
  else
    printf '%s\n' "$line" >> "$TMP_BODY"
  fi
done < "$INPUT"

CSP="default-src 'none'; connect-src 'none'; img-src data:; font-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; style-src ${STYLE_HASHES[*]}; script-src ${SCRIPT_HASHES[*]}"

: > "$TMP_OUTPUT"
CSP_INJECTED=0
while IFS= read -r line || [[ -n "$line" ]]; do
  printf '%s\n' "$line" >> "$TMP_OUTPUT"
  if [[ "$CSP_INJECTED" -eq 0 && "$line" == *'<meta charset="UTF-8">'* ]]; then
    printf '  <meta http-equiv="Content-Security-Policy" content="%s">\n' "$CSP" >> "$TMP_OUTPUT"
    CSP_INJECTED=1
  fi
done < "$TMP_BODY"

if [[ "$CSP_INJECTED" -ne 1 ]]; then
  echo "Error: could not find charset meta tag to inject CSP" >&2
  exit 1
fi

mv "$TMP_OUTPUT" "$OUTPUT"

if command -v sha256sum >/dev/null 2>&1; then
  (cd "$DIST_DIR" && sha256sum "$(basename "$OUTPUT")" > "$(basename "$CHECKSUM_OUTPUT")")
elif command -v shasum >/dev/null 2>&1; then
  (cd "$DIST_DIR" && shasum -a 256 "$(basename "$OUTPUT")" > "$(basename "$CHECKSUM_OUTPUT")")
fi

SIZE=$(wc -c < "$OUTPUT" | tr -d ' ')
echo "Done. Output: $OUTPUT ($SIZE bytes)" >&2
if [[ -f "$CHECKSUM_OUTPUT" ]]; then
  echo "Checksum: $CHECKSUM_OUTPUT" >&2
fi
