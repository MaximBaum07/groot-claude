#!/usr/bin/env node
// groot — UserPromptSubmit hook. Detects mood switches (slash command or natural
// language), applies them (flag + theme + spinner + badge), and re-injects the
// active mood's speech style every turn.

const { GROOTS, getActive, applyMood, clearMood } = require('./groot-config');

// Natural-language aliases → slug.
const ALIASES = {
  baby: ['baby groot', 'baby', 'lil groot', 'little groot'],
  teen: ['teen groot', 'teenage groot', 'teen', 'teenage'],
  we: ['we are groot', 'we groot'],
  groot: ['groot', 'i am groot']
};

function slugFromNatural(lower) {
  for (const [slug, names] of Object.entries(ALIASES)) {
    for (const n of names) {
      if (new RegExp('\\b' + n.replace(/[-\s]/g, '[-\\s]') + '\\b').test(lower)) return slug;
    }
  }
  return null;
}

let input = '';
process.stdin.on('data', d => { input += d; });
process.stdin.on('end', () => {
  try {
    const data = JSON.parse(input);
    const prompt = (data.prompt || '').trim();
    const lower = prompt.toLowerCase();

    const OFF = /\b(stop|disable|turn off|deactivate|end)\b.*\bgroot\b/i.test(prompt) ||
                /\bgroot\b.*\b(off|stop|disable)\b/i.test(prompt) ||
                /^\/groot(?::groot)?\s+(off|stop|disable)\b/i.test(lower) ||
                /\bnormal mode\b/i.test(prompt);

    let target; // undefined = no change, null = off, string = slug
    const slash = /^\/groot(?::groot)?\b\s*(\S*)/i.exec(lower);

    if (OFF) {
      target = null;
    } else if (slash) {
      const arg = slash[1] || '';
      if (arg === '' || arg === 'on') target = 'groot';
      else if (['list', 'help', 'status', 'update'].includes(arg)) target = undefined; // command handles
      else if (GROOTS[arg]) target = arg;
      else target = undefined; // unknown arg, leave as-is
    } else if (/\b(activate|enable|switch to|be|talk like|speak like|play|become)\b/i.test(prompt) && /\bgroot\b/i.test(lower)) {
      target = slugFromNatural(lower) || 'groot';
    }

    const current = getActive();
    if (target === null && current) {
      clearMood();
    } else if (typeof target === 'string' && target !== current) {
      applyMood(target);
    }

    // Per-turn reinforcement of the active mood's voice.
    const now = getActive();
    if (now) {
      const c = GROOTS[now];
      process.stdout.write(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'UserPromptSubmit',
          additionalContext: 'GROOT MODE ACTIVE — ' + c.name + '. ' + c.speech +
            ' Code/commits/security: write normal.'
        }
      }));
    }
  } catch (e) { /* silent */ }
});
