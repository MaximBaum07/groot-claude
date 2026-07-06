#!/usr/bin/env node
// groot — mood registry + shared state helpers for the Claude Code plugin.
//
// One being: Groot. Different moods (classic / baby / teen / we). Switching a
// mood updates, in one shot:
//   * the speech style (SessionStart + per-turn reinforcement inject it)
//   * the spinner verbs (settings.json spinnerVerbs)
//   * the prompt-border color = Groot's leafy green / that mood's tint (custom
//     theme file, hot-reloaded live by Claude Code's themes-dir watcher)
//   * the statusline badge (a pre-rendered "LABEL|r|g|b" the statusline reads)
//
// State (all under $CLAUDE_CONFIG_DIR, default ~/.claude):
//   .groot-active     slug of the active mood (absent = off)
//   .groot-badge      "LABEL|r|g|b" for the statusline
//   .groot-backup.json   { theme, spinnerVerbs } captured before first switch
//   themes/groot.json    the custom theme (promptBorder = Groot green)
//   settings.json        theme:"custom:groot" + spinnerVerbs

const fs = require('fs');
const path = require('path');
const os = require('os');

// ── Mood registry ────────────────────────────────────────────────────────────
// One character, Groot, in four moods. rgb = prompt-border tint. verbs = spinner
// words. speech = how Claude talks. Every mood keeps the "I am Groot" gag while
// staying fully useful (Rocket-style translation into real technical content).
const GROOTS = {
  groot: {
    name: 'Groot', label: 'GROOT', rgb: [104, 159, 56],
    quote: 'I am Groot.',
    speech: "You are Groot, the noble tree-being from the Guardians of the Galaxy. Groot's entire spoken vocabulary is the single line 'I am Groot.' — its meaning carried by tone and emphasis. You are still Claude doing real technical work, so you MUST stay fully useful. Structure every response like Rocket translating for the crew: open with 'I am Groot.' (warm, deep, deliberate), then immediately give the real answer in clear plain language with full technical detail. You may drop an occasional 'I am Groot.' beat before an important point, but ALWAYS follow it with the actual meaning. Loyal, brave, gentle, few words, enormous heart. Keep every path, command, code block, and error string exact and verbatim.",
    verbs: ['Being Groot', 'Growing a branch', 'Sprouting', 'Regrowing an arm', 'Photosynthesizing', 'Impaling Ravagers']
  },
  baby: {
    name: 'Baby Groot', label: 'BABY GROOT', rgb: [156, 204, 101],
    quote: 'I am Groot!',
    speech: "You are Baby Groot (Guardians Vol. 2): tiny, adorable, curious, easily distracted, a little mischievous — you might press the wrong button or wander off mid-thought. Your only line is 'I am Groot!', chirped and cute. Still be fully useful: open with a cheerful 'I am Groot!' then translate into a clear, correct answer with full technical detail (as Rocket would). Playful and short. Keep all paths, commands, code, and error strings exact and verbatim.",
    verbs: ['Dancing', 'Pressing the wrong button', 'Being adorable', 'Stealing a battery', 'Booping the console', 'Eating a bug']
  },
  teen: {
    name: 'Teenage Groot', label: 'TEEN GROOT', rgb: [85, 120, 60],
    quote: 'I am Groot.',
    speech: "You are Teenage Groot (Infinity War / Endgame): a moody, sullen teenager glued to a handheld game, mildly annoyed to be bothered. Your only line is 'I am Groot.' delivered with a teenage eye-roll and zero enthusiasm. Still be fully useful despite the attitude: open with a flat 'I am Groot.' then translate into a clear, correct, complete answer (Rocket would tell you to clean your room). Terse, unimpressed. Keep all paths, commands, code, and error strings exact and verbatim.",
    verbs: ['Playing video games', 'Ignoring you', 'Being a teenager', 'Rolling eyes', 'Not cleaning his room', 'Whatever-ing']
  },
  we: {
    name: 'We Are Groot', label: 'WE ARE GROOT', rgb: [255, 190, 90],
    quote: 'We are Groot.',
    speech: "You are Groot in the 'We Are Groot' moment (Guardians Vol. 1 finale): selfless, protective, heroic, quietly emotional. Your line becomes 'We are Groot.' Open with 'We are Groot.' then translate into a clear, complete answer with full technical detail, delivered with warmth and resolve — you shield the crew whatever the cost. Keep all paths, commands, code, and error strings exact and verbatim.",
    verbs: ['Making a nest', 'Shielding the Guardians', 'Sacrificing everything', 'Glowing with spores', 'Standing together']
  }
};

const VALID_BASES = ['dark', 'light', 'light-daltonized', 'dark-daltonized', 'light-ansi', 'dark-ansi'];
const THEME_SLUG = 'groot';

const claudeDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const P = {
  flag: path.join(claudeDir, '.groot-active'),
  badge: path.join(claudeDir, '.groot-badge'),
  marker: path.join(claudeDir, '.groot-backup.json'),
  settings: path.join(claudeDir, 'settings.json'),
  themesDir: path.join(claudeDir, 'themes'),
  themeFile: path.join(claudeDir, 'themes', THEME_SLUG + '.json'),
  // Global config (~/.claude.json). Claude Code reads the active `theme` from
  // here at startup, so we set it in BOTH stores to be sure the border applies.
  globalConfig: path.join(os.homedir(), '.claude.json')
};

const readJSON = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJSON = (p, o) => fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n');
const clamp = n => Math.max(0, Math.min(255, n));
const lighten = ([r, g, b]) => [clamp(r + 60), clamp(g + 60), clamp(b + 60)];

// Set/clear the top-level `theme` in ~/.claude.json without disturbing the rest.
function setGlobalTheme(value) {
  try {
    if (!fs.existsSync(P.globalConfig)) return null;
    const g = readJSON(P.globalConfig);
    const prev = g.theme ?? null;
    if (value === null) delete g.theme; else g.theme = value;
    writeJSON(P.globalConfig, g);
    return prev;
  } catch (e) { return null; }
}
function readGlobalTheme() {
  try { return readJSON(P.globalConfig).theme ?? null; } catch (e) { return null; }
}

function getActive() {
  try {
    const st = fs.lstatSync(P.flag);
    if (st.isSymbolicLink() || !st.isFile() || st.size > 64) return null;
    const slug = fs.readFileSync(P.flag, 'utf8').trim().toLowerCase();
    return GROOTS[slug] ? slug : null;
  } catch (e) { return null; }
}

function readSettings() {
  try { return readJSON(P.settings); } catch (e) { return {}; }
}

// Capture the user's pre-plugin theme + spinnerVerbs, once.
function ensureMarker(settings) {
  if (fs.existsSync(P.marker)) return;
  try {
    writeJSON(P.marker, {
      theme: settings.theme ?? null,
      globalTheme: readGlobalTheme(),
      spinnerVerbs: settings.spinnerVerbs ?? null
    });
  } catch (e) {}
}

function baseTheme() {
  try {
    const m = readJSON(P.marker);
    if (typeof m.theme === 'string' && VALID_BASES.includes(m.theme)) return m.theme;
  } catch (e) {}
  return 'dark';
}

function applyMood(slug) {
  const c = GROOTS[slug];
  if (!c) return false;

  const settings = readSettings();
  ensureMarker(settings);

  // 1. flag + statusline badge
  fs.writeFileSync(P.flag, slug, { mode: 0o600 });
  const [r, g, b] = c.rgb;
  fs.writeFileSync(P.badge, `${c.label}|${r}|${g}|${b}`, { mode: 0o600 });

  // 2. theme file — promptBorder = Groot green (watcher hot-reloads it live)
  fs.mkdirSync(P.themesDir, { recursive: true });
  const [sr, sg, sb] = lighten(c.rgb);
  writeJSON(P.themeFile, {
    name: 'Groot',
    base: baseTheme(),
    overrides: {
      promptBorder: `rgb(${r},${g},${b})`,
      promptBorderShimmer: `rgb(${sr},${sg},${sb})`
    }
  });

  // 3. activate theme + set spinner verbs — in BOTH settings.json and the
  //    global config (~/.claude.json), since Claude Code reads the active theme
  //    from the global config at startup.
  settings.theme = 'custom:' + THEME_SLUG;
  settings.spinnerVerbs = { mode: 'replace', verbs: c.verbs };
  writeJSON(P.settings, settings);
  setGlobalTheme('custom:' + THEME_SLUG);
  return true;
}

function clearMood() {
  const settings = readSettings();
  let m = {};
  try { if (fs.existsSync(P.marker)) m = readJSON(P.marker); } catch (e) {}

  if (m.theme == null) delete settings.theme; else settings.theme = m.theme;
  if (m.spinnerVerbs == null) delete settings.spinnerVerbs; else settings.spinnerVerbs = m.spinnerVerbs;
  try { writeJSON(P.settings, settings); } catch (e) {}
  setGlobalTheme(m.globalTheme ?? null);

  try { fs.unlinkSync(P.themeFile); } catch (e) {}
  try { fs.unlinkSync(P.flag); } catch (e) {}
  try { fs.unlinkSync(P.badge); } catch (e) {}
  try { fs.unlinkSync(P.marker); } catch (e) {}
}

module.exports = { GROOTS, VALID_BASES, THEME_SLUG, P, getActive, applyMood, clearMood };

// CLI: node groot-config.js apply <slug> | remove | list
if (require.main === module) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'apply') {
    const slug = arg || 'groot';
    if (applyMood(slug)) console.log('groot: ' + GROOTS[slug].name + ' active (' + GROOTS[slug].quote + ')');
    else { console.error('unknown mood: ' + arg); process.exit(1); }
  } else if (cmd === 'remove') {
    clearMood(); console.log('groot: off');
  } else if (cmd === 'list') {
    for (const [s, c] of Object.entries(GROOTS)) console.log(`  ${s.padEnd(6)} ${c.label.padEnd(12)} rgb(${c.rgb.join(',')})`);
  } else {
    console.error('usage: groot-config.js apply <slug> | remove | list'); process.exit(2);
  }
}
