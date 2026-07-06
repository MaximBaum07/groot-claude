#!/bin/bash
# groot — standalone hook installer for Claude Code.
# Installs SessionStart + UserPromptSubmit hooks, the /groot command, and a
# statusline that shows the active mood (combined with any existing one).
# Spinner verbs + prompt-border color are set per-mood when you switch.
set -e

FORCE=0
for arg in "$@"; do case "$arg" in --force|-f) FORCE=1 ;; esac; done

if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: 'node' is required (merges hook config into settings.json safely)."
  exit 1
fi

CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
HOOKS_DIR="$CLAUDE_DIR/hooks"
SETTINGS="$CLAUDE_DIR/settings.json"

HOOK_FILES=("groot-config.js" "groot-activate.js" "groot-tracker.js" "groot-statusline.sh")

SCRIPT_DIR=""
if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "${BASH_SOURCE[0]}" ]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd)"
fi
if [ -z "$SCRIPT_DIR" ] || [ ! -f "$SCRIPT_DIR/groot-config.js" ]; then
  echo "ERROR: could not locate groot hook sources next to this script."; exit 1
fi

[ "$FORCE" -eq 1 ] && echo "Reinstalling groot hooks (--force)..." || echo "Installing groot hooks..."

# 1. Copy hook files
mkdir -p "$HOOKS_DIR"
for h in "${HOOK_FILES[@]}"; do cp "$SCRIPT_DIR/$h" "$HOOKS_DIR/$h"; echo "  Installed: $HOOKS_DIR/$h"; done
chmod +x "$HOOKS_DIR/groot-statusline.sh"

# 2. Copy the /groot skill (this is what registers the slash command)
if [ -f "$SCRIPT_DIR/../skills/groot/SKILL.md" ]; then
  mkdir -p "$CLAUDE_DIR/skills/groot"
  cp "$SCRIPT_DIR/../skills/groot/SKILL.md" "$CLAUDE_DIR/skills/groot/SKILL.md"
  echo "  Installed: $CLAUDE_DIR/skills/groot/SKILL.md"
fi
# clean up any stale .toml command from earlier installs
rm -f "$CLAUDE_DIR/commands/groot.toml"

# 3. Wire hooks + statusline (idempotent, with combiner)
if [ ! -f "$SETTINGS" ]; then echo '{}' > "$SETTINGS"; fi
cp "$SETTINGS" "$SETTINGS.bak"

GR_SETTINGS="$SETTINGS" GR_HOOKS_DIR="$HOOKS_DIR" GR_CLAUDE_DIR="$CLAUDE_DIR" node -e '
  const fs = require("fs");
  const settingsPath = process.env.GR_SETTINGS;
  const hooksDir = process.env.GR_HOOKS_DIR;
  const claudeDir = process.env.GR_CLAUDE_DIR;
  const managed = hooksDir + "/groot-statusline.sh";
  const managedCmd = "bash \"" + managed + "\"";
  const wrapPath = claudeDir + "/.groot-wrapped-statusline";
  const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
  if (!settings.hooks) settings.hooks = {};

  const has = (ev) => Array.isArray(settings.hooks[ev]) &&
    settings.hooks[ev].some(e => e.hooks && e.hooks.some(h => h.command && h.command.includes("groot-")));

  if (!settings.hooks.SessionStart) settings.hooks.SessionStart = [];
  if (!has("SessionStart")) settings.hooks.SessionStart.push({ hooks: [{
    type: "command", command: "node \"" + hooksDir + "/groot-activate.js\"", timeout: 5, statusMessage: "Loading Groot mode..." }]});

  if (!settings.hooks.UserPromptSubmit) settings.hooks.UserPromptSubmit = [];
  if (!has("UserPromptSubmit")) settings.hooks.UserPromptSubmit.push({ hooks: [{
    type: "command", command: "node \"" + hooksDir + "/groot-tracker.js\"", timeout: 5, statusMessage: "Tracking Groot mode..." }]});

  if (!settings.statusLine) {
    settings.statusLine = { type: "command", command: managedCmd };
    console.log("  Statusline configured (fresh).");
  } else {
    const cur = typeof settings.statusLine === "string" ? settings.statusLine : (settings.statusLine.command || "");
    if (cur.includes("groot-statusline")) {
      console.log("  Statusline already wired.");
    } else {
      if (!fs.existsSync(wrapPath)) fs.writeFileSync(wrapPath, cur, { mode: 0o600 });
      const preserved = (settings.statusLine && typeof settings.statusLine === "object") ? Object.assign({}, settings.statusLine) : {};
      preserved.type = "command"; preserved.command = managedCmd;
      settings.statusLine = preserved;
      console.log("  Existing statusline COMBINED — Groot badge prepends to it.");
      console.log("  Original saved to " + wrapPath + ".");
    }
  }

  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
  console.log("  Hooks wired in settings.json (backup: " + settingsPath + ".bak).");
'

echo ""
echo "Done! Restart Claude Code, then:"
echo "  /groot            become Groot (I am Groot.)"
echo "  /groot baby       Baby Groot     /groot teen   Teenage Groot"
echo "  /groot we         We Are Groot   /groot list   show moods"
echo "  /groot off        back to normal"
echo ""
echo "Prompt border (Groot green): first time, open /theme and pick \"Groot\" once (no restart)."
