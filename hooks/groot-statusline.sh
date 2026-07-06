#!/bin/bash
# groot — statusline. Shows the active mood's [LABEL] in Groot's color (24-bit
# truecolor), combined with any existing statusline.
#
# The active mood writes "LABEL|r|g|b" to $CLAUDE_CONFIG_DIR/.groot-badge.
# Combiner: the installer saved any prior statusline command to
# $CLAUDE_CONFIG_DIR/.groot-wrapped-statusline; we run it (forwarding stdin) and
# prepend the badge.

CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
BADGE_FILE="$CLAUDE_DIR/.groot-badge"
WRAP="$CLAUDE_DIR/.groot-wrapped-statusline"

INPUT=""
if [ ! -t 0 ]; then INPUT=$(cat); fi

# ── Badge ────────────────────────────────────────────────────────────────────
BADGE=""
if [ ! -L "$BADGE_FILE" ] && [ -f "$BADGE_FILE" ]; then
  RAW=$(head -c 64 "$BADGE_FILE" 2>/dev/null | tr -d '\n\r')
  LABEL=${RAW%%|*}
  REST=${RAW#*|}
  R=${REST%%|*}; REST=${REST#*|}
  G=${REST%%|*}; B=${REST#*|}
  # validate: label is [A-Z0-9 -], rgb numeric
  case "$LABEL" in *[!A-Z0-9\ -]*) LABEL="" ;; esac
  case "$R$G$B" in ''|*[!0-9]*) LABEL="" ;; esac
  if [ -n "$LABEL" ]; then
    BADGE=$(printf '\033[38;2;%s;%s;%sm[%s]\033[0m' "$R" "$G" "$B" "$LABEL")
  fi
fi

# ── Wrapped (original) statusline ────────────────────────────────────────────
ORIG_OUT=""
if [ ! -L "$WRAP" ] && [ -f "$WRAP" ]; then
  ORIG_CMD=$(head -c 4096 "$WRAP" 2>/dev/null)
  if [ -n "$ORIG_CMD" ]; then
    ORIG_OUT=$(printf '%s' "$INPUT" | eval "$ORIG_CMD" 2>/dev/null)
  fi
fi

# ── Combine ──────────────────────────────────────────────────────────────────
if [ -n "$BADGE" ] && [ -n "$ORIG_OUT" ]; then
  printf '%s %s' "$BADGE" "$ORIG_OUT"
elif [ -n "$BADGE" ]; then
  printf '%s' "$BADGE"
elif [ -n "$ORIG_OUT" ]; then
  printf '%s' "$ORIG_OUT"
fi
