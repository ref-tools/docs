#!/usr/bin/env bash
# Fail if any tracked file contains something shaped like an API key.
# Matches are printed as file:line with the key masked after its prefix and 4 characters.
# Known non-secrets go in scripts/secret-shapes-allowlist.txt, one exact
# match per line (lines starting with # are ignored).
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

patterns=(
  'ref-[0-9a-f]{20,}'
  'sk-ant-[A-Za-z0-9_-]{20,}'
  'sk-proj-[A-Za-z0-9_-]{20,}'
  'sk-[A-Za-z0-9]{32,}'
  'ghp_[A-Za-z0-9]{36}'
  'github_pat_[A-Za-z0-9_]{20,}'
  'AKIA[0-9A-Z]{16}'
  'xox[bp]-[A-Za-z0-9-]{10,}'
)

allowlist="scripts/secret-shapes-allowlist.txt"

args=()
for p in "${patterns[@]}"; do
  args+=(-e "$p")
done

hits=0
while IFS= read -r line; do
  file="${line%%:*}"
  rest="${line#*:}"
  lineno="${rest%%:*}"
  text="${rest#*:}"
  for p in "${patterns[@]}"; do
    while IFS= read -r match; do
      [ -n "$match" ] || continue
      if [ -f "$allowlist" ] && grep -vE '^[[:space:]]*(#|$)' "$allowlist" | grep -qxF -- "$match"; then
        continue
      fi
      echo "$file:$lineno: ${match:0:8}… (${#match} chars)"
      hits=$((hits + 1))
    done < <(printf '%s\n' "$text" | grep -oE -- "$p" || true)
  done
done < <(git grep -nIE "${args[@]}" -- . || true)

if [ "$hits" -gt 0 ]; then
  echo "Found $hits secret-shaped string(s). Replace each with a placeholder such as <your-api-key>." >&2
  exit 1
fi
echo "No secret-shaped strings found."
