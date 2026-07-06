#!/bin/bash
# groot — installer for Claude Code.
#   git clone <repo> ~/groot && bash ~/groot/install.sh
#
# Wires the hooks + Groot statusline (combined with any existing statusline)
# into ~/.claude/settings.json. Spinner verbs + prompt-border color are set
# per-mood when you switch. If the `claude` CLI is present, also registers the
# plugin.
#
# Flags: --force (reinstall), --no-plugin (hooks-only).
set -e

FORCE=0; NO_PLUGIN=0
for arg in "$@"; do case "$arg" in
  --force|-f) FORCE=1 ;;
  --no-plugin) NO_PLUGIN=1 ;;
  -h|--help) echo "usage: install.sh [--force] [--no-plugin]"; exit 0 ;;
esac; done

G=$'\033[38;2;104;159;56m'; RESET=$'\033[0m'
[ -t 1 ] || { G=""; RESET=""; }
say() { printf '%s%s%s\n' "$G" "$1" "$RESET"; }

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

say "🌳 groot installer"
echo "  $ROOT"; echo

HOOK_ARGS=""; [ "$FORCE" -eq 1 ] && HOOK_ARGS="--force"
# shellcheck disable=SC2086
bash "$ROOT/hooks/install.sh" $HOOK_ARGS

if [ "$NO_PLUGIN" -eq 0 ] && command -v claude >/dev/null 2>&1; then
  echo; say "→ registering groot as a Claude Code plugin"
  if [ "$FORCE" -eq 0 ] && claude plugin list 2>/dev/null | grep -qi '\bgroot\b'; then
    echo "  plugin already registered (use --force to reinstall)"
  else
    claude plugin marketplace add "$ROOT" 2>/dev/null || echo "  (marketplace add skipped)"
    claude plugin install "groot@groot" 2>/dev/null || echo "  (plugin install skipped — hooks install already active)"
  fi
fi

echo; say "🌳 done"
echo "  Restart Claude Code, then:  /groot        (I am Groot.)"
echo "                              /groot baby   (Baby Groot)"
echo "                              /groot off"
echo "  Update later:               bash $ROOT/update.sh"
