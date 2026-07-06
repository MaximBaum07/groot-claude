#!/usr/bin/env node
// groot — SessionStart hook. If a mood is active, re-assert its theme + spinner
// (so the border/verbs persist across sessions) and emit its speech ruleset as
// hidden context. Also nudges statusline setup if missing.

const fs = require('fs');
const path = require('path');
const { GROOTS, getActive, applyMood, P } = require('./groot-config');

const active = getActive();
if (!active) { process.stdout.write('OK'); process.exit(0); }

const c = GROOTS[active];

// Re-assert theme + spinner so the border color and spinner verbs are correct
// for this mood every session (idempotent).
try { applyMood(active); } catch (e) {}

let output =
  'GROOT MODE ACTIVE — ' + c.name + '\n\n' +
  c.speech + '\n\n' +
  'Persistence: stay in character every response until "/groot off" or "normal mode". ' +
  'Code, commit messages, PR descriptions, and config files: write normal, always. ' +
  'Security warnings and irreversible-action confirmations: plain, ordered speech.\n\n' +
  'Signature line, use sparingly: "' + c.quote + '"';

// Statusline nudge if nothing configured.
try {
  const settings = fs.existsSync(P.settings) ? JSON.parse(fs.readFileSync(P.settings, 'utf8')) : {};
  if (!settings.statusLine) {
    const scriptPath = path.join(__dirname, 'groot-statusline.sh');
    const snippet = '"statusLine": { "type": "command", "command": ' + JSON.stringify('bash "' + scriptPath + '"') + ' }';
    output += '\n\nSTATUSLINE SETUP NEEDED: the groot plugin shows the active mood in the statusline. ' +
      'Not configured yet. Add to ' + P.settings + ': ' + snippet +
      ' If a statusline already exists, run the plugin hooks/install.sh to combine them. Offer to set this up.';
  }
} catch (e) {}

process.stdout.write(output);
