#!/bin/bash
# groot — updater. Pulls latest (if a git checkout) and reinstalls over the top.
set -e
G=$'\033[38;2;104;159;56m'; RESET=$'\033[0m'; [ -t 1 ] || { G=""; RESET=""; }
say() { printf '%s%s%s\n' "$G" "$1" "$RESET"; }
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

say "🌳 groot update"
if [ -d "$ROOT/.git" ] && command -v git >/dev/null 2>&1; then
  echo "  git pull..."; git -C "$ROOT" pull --ff-only || echo "  (git pull skipped)"
else
  echo "  not a git checkout — updating from local files"
fi

bash "$ROOT/install.sh" --force --no-plugin
command -v claude >/dev/null 2>&1 && { claude plugin update groot 2>/dev/null || claude plugin install "groot@groot" 2>/dev/null || true; }

echo; say "🌳 updated"
echo "  Restart Claude Code to pick up the new version."
