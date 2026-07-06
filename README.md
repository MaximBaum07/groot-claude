# groot 🌳

A Groot mode for Claude Code. Claude becomes Groot: every reply opens with
**"I am Groot."** and then, the way Rocket translates for the crew, gives the
real answer in clear language with full technical detail. The loading spinner
shows Groot lines, the statusline flies the active mood in Groot green, and the
prompt border glows Groot green. Switch moods live. Technical accuracy is always
kept — code, commits, paths, and error strings stay exact.

## Features

- **Groot voice** — Claude speaks as Groot ("I am Groot.") then translates, so
  it stays funny *and* fully useful.
- **Four moods** — one command each: classic **Groot**, **Baby Groot**,
  **Teenage Groot**, and **We Are Groot**.
- **Per-mood spinner words** — "Regrowing an arm…", "Pressing the wrong button…",
  "Playing video games…" (official `spinnerVerbs`).
- **Statusline badge** — shows the active mood in Groot green (24-bit), combined
  with any statusline you already have.
- **Groot-green prompt border** — the input-box border turns Groot green and
  recolors live when you switch moods (custom theme, hot-reloaded).

## Install

```bash
git clone <this-repo> ~/groot
bash ~/groot/install.sh
```

Restart Claude Code, then:

```
/groot            become Groot
/groot baby       Baby Groot
/groot teen       Teenage Groot
/groot we         We Are Groot
/groot list       show all moods
/groot off        back to normal
```

**Prompt border, one-time:** the border uses a custom theme. The first time,
open `/theme` and pick **Groot** (no restart). After that, switching moods
recolors the border live; new sessions apply it automatically.

## Moods

| Command | Mood | Color |
|---|---|---|
| `/groot` | Groot (classic) | leafy green |
| `/groot baby` | Baby Groot | bright lime |
| `/groot teen` | Teenage Groot | moody green |
| `/groot we` | We Are Groot | glowing amber |

Natural language works too: "be groot", "talk like groot", "baby groot",
"groot off". Groot answers "I am Groot." then a plain-language translation in the
same reply, so technical detail stays exact.

## Commands

| Command | Effect |
|---|---|
| `/groot` / `/groot on` | Become classic Groot. |
| `/groot <mood>` | Switch mood (baby, teen, we). |
| `/groot off` | Back to normal speech. |
| `/groot list` | List moods + colors. |
| `/groot status` | Show the active mood. |
| `/groot update` | Pull latest + re-wire. |

## Update / Uninstall

```bash
bash ~/groot/update.sh
bash ~/groot/hooks/uninstall.sh   # restores theme, spinner verbs, statusline
```

## How it works

| Piece | File | Role |
|---|---|---|
| Mood registry | `hooks/groot-config.js` | All moods (voice, color, spinner verbs) + apply/clear state. |
| SessionStart hook | `hooks/groot-activate.js` | Re-asserts the active mood's theme/spinner and emits its voice. |
| UserPromptSubmit hook | `hooks/groot-tracker.js` | Detects `/groot <mood>` (and natural language), switches, reinforces the voice each turn. |
| Statusline | `hooks/groot-statusline.sh` | Renders the mood badge in Groot green; prepends to any wrapped statusline. |

State under `~/.claude/`: `.groot-active` (slug), `.groot-badge`
(`LABEL|r|g|b`), `.groot-backup.json` (your original theme + spinner verbs),
`.groot-wrapped-statusline` (your original statusline), `themes/groot.json`
(the live Groot-green theme).

**Honest caveats:** the prompt-border color is set via Claude Code's custom-theme
system (reverse-engineered but stable); switching moods rewrites the watched
theme file so the color updates live. The border sets a *color* — there is no
supported permanent border animation. Spinner verbs are read at startup, so a
mood's verbs fully apply on the next session (the border and statusline update
immediately). This plugin drives the same theme/spinner/statusline slots as other
voice-mode plugins (e.g. starwars), so run one at a time.
