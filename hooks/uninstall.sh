#!/bin/bash
# groot — uninstaller. Restores theme + spinner verbs + statusline, removes hooks
# and state.
set -e

if ! command -v node >/dev/null 2>&1; then echo "ERROR: 'node' required."; exit 1; fi

CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
HOOKS_DIR="$CLAUDE_DIR/hooks"
SETTINGS="$CLAUDE_DIR/settings.json"

echo "Uninstalling groot..."

# Restore theme + spinner (clearMood) while groot-config still exists.
if [ -f "$HOOKS_DIR/groot-config.js" ]; then
  CLAUDE_CONFIG_DIR="$CLAUDE_DIR" node "$HOOKS_DIR/groot-config.js" remove 2>/dev/null || true
fi

for f in groot-config.js groot-activate.js groot-tracker.js groot-statusline.sh; do
  rm -f "$HOOKS_DIR/$f" && echo "  Removed: $HOOKS_DIR/$f"
done
rm -f "$CLAUDE_DIR/commands/groot.toml"
rm -rf "$CLAUDE_DIR/skills/groot"
rm -f "$CLAUDE_DIR/.groot-active" "$CLAUDE_DIR/.groot-badge" "$CLAUDE_DIR/.groot-backup.json"
rm -f "$CLAUDE_DIR/themes/groot.json"

if [ ! -f "$SETTINGS" ]; then echo "No settings.json — done."; exit 0; fi
cp "$SETTINGS" "$SETTINGS.bak"

GR_SETTINGS="$SETTINGS" GR_CLAUDE_DIR="$CLAUDE_DIR" node -e '
  const fs = require("fs");
  const settingsPath = process.env.GR_SETTINGS;
  const claudeDir = process.env.GR_CLAUDE_DIR;
  const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));

  const strip = (ev) => {
    if (!Array.isArray(settings.hooks?.[ev])) return;
    settings.hooks[ev] = settings.hooks[ev].filter(e => !(e.hooks && e.hooks.some(h => h.command && h.command.includes("groot-"))));
    if (settings.hooks[ev].length === 0) delete settings.hooks[ev];
  };
  strip("SessionStart"); strip("UserPromptSubmit");
  if (settings.hooks && Object.keys(settings.hooks).length === 0) delete settings.hooks;

  const wrapPath = claudeDir + "/.groot-wrapped-statusline";
  const cur = typeof settings.statusLine === "string" ? settings.statusLine : (settings.statusLine?.command || "");
  if (cur.includes("groot-statusline")) {
    if (fs.existsSync(wrapPath)) { settings.statusLine = { type: "command", command: fs.readFileSync(wrapPath, "utf8") }; console.log("  Restored original statusline."); }
    else { delete settings.statusLine; console.log("  Removed groot statusline."); }
  }
  try { fs.unlinkSync(wrapPath); } catch (e) {}

  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
  console.log("  Unwired settings.json (backup: " + settingsPath + ".bak).");
'
echo "Done. We are Groot. Restart Claude Code."
