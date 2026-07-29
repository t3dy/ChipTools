# ChipTools

[Open the ChipTools website](https://t3dy.github.io/ChipTools/)

ChipTools is a prototype and design dossier for **ChipScribe**, a deterministic chiptune composition workbench for NES/SNES-flavored scores and REAPER projects. The site documents the product concept, demonstrates the macro-language workflow, shows planned interface surfaces, and includes export foundations for macro text, MIDI, and REAPER `.rpp` projects.

## What the Site Includes

- **Studio**: edit ChipScribe macro scripts, draft scripts from natural-language prompts, compile deterministic note events, make small event edits, and export macro, MIDI, or REAPER project files.
- **Features**: hardware-aware composition goals, deterministic generation, REAPER assembly, trope libraries, manual editing, and AI-assisted script workflows.
- **Interfaces**: mockups for the pattern sequencer, chip mixer, macro assistant, planned score view, trope browser, instrument designer, and REAPER export inspector.
- **Macro Docs**: glossary and reference pattern for the current macro-language prototype.
- **AI Guide**: practical prompt tips for using agents as script-writing partners while keeping the deterministic macro script as the source of truth.

## Macro Language Snapshot

```txt
project "Atonal Mushroom Opera" {
  platform nes
  tempo 96
  meter 5/8
  key chromatic
  seed 42

  section "Act I Pipe Recitative" bars 1..12 trope pointillist energy sparse
  track "Pulse Soprano" role melody instrument nes.pulse(width: 12.5, vibrato: light)

  row [C, F#, D, G#, E, Bb, F, B, Eb, A, Db, G]
  generate melody style twelve_tone density pointillist
}
```

Core ideas:

- `project` names and contains a composition.
- `platform` selects the target chip-sound model.
- `section` creates named bar ranges that export as arrangement regions.
- `track` creates labeled musical layers with roles and instruments.
- `row` supplies serial pitch material.
- `generate` creates deterministic events for a role and style.
- `seed` makes generated output repeatable.

## Working With AI Agents

Use AI to write or revise macro scripts, not to hide the music inside opaque output. Good requests name the platform, form, mood, references, frozen layers, and which decisions the agent may make.

Example:

```txt
Write a ChipScribe macro script.
Platform: NES strict mode.
Form: 24 bars, intro plus loop.
Mood: anxious comic opera.
References: Berg-like atonality, Webern pointillism, early platformer timbres.
Preserve: triangle bass register and row order.
Decide for me: tempo, percussion density, countermelody spacing.
Return: macro script plus a short explanation of each section.
```

## Local Development

```bash
npm install
npm run dev
```

Build the production site:

```bash
npm run build
```

## Deployment

The repository is configured for GitHub Pages through `.github/workflows/deploy.yml`. Pushing to `main` builds the Vite app and publishes `dist` to:

https://t3dy.github.io/ChipTools/
