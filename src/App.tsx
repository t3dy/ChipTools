import { useMemo, useState } from "react";
import {
  AudioWaveform,
  Bot,
  Boxes,
  Braces,
  ClipboardList,
  Download,
  FileAudio,
  Gauge,
  Layers3,
  Library,
  ListMusic,
  Music2,
  Play,
  RefreshCw,
  Route,
  Save,
  SlidersHorizontal,
  Sparkles,
  Wand2
} from "lucide-react";
import { compileScript, exampleScripts, projectSummary, updateEvent, type NoteEvent } from "./musicEngine";
import { downloadMidi, downloadText, makeMidi, makeReaperProject } from "./exporters";

type View = "studio" | "features" | "mockups" | "language" | "agents";

const views: Array<{ id: View; label: string }> = [
  { id: "studio", label: "Studio" },
  { id: "features", label: "Features" },
  { id: "mockups", label: "Interfaces" },
  { id: "language", label: "Macro Docs" },
  { id: "agents", label: "AI Guide" }
];

const tropeSnippets = [
  {
    name: "Heroic NES Lead",
    script: `\n  section "Heroic Lift" bars 33..40 trope heroic energy high\n  generate melody style mario_like density bright`
  },
  {
    name: "Pointillist Row",
    script: `\n  row [C, F#, D, G#, E, Bb, F, B, Eb, A, Db, G]\n  generate melody style twelve_tone density pointillist`
  },
  {
    name: "Triangle Octaves",
    script: `\n  generate bass style triangle_octaves`
  },
  {
    name: "Sparse Noise Stage",
    script: `\n  generate drums style sparse_noise`
  }
];

const nlExamples = [
  "Make me an opera with voices drawn from the first three NES Mario games, nearly atonal, inspired by Berg and Webern.",
  "Create a tense ice dungeon loop with triangle bass pedal tones and fragile pulse countermelodies.",
  "Build a bright overworld cue that starts simple, then adds a heroic call-and-response section."
];

const featureGroups = [
  {
    icon: Gauge,
    title: "Hardware-Aware Composition",
    body: "NES mode models pulse, triangle, noise, and DPCM roles, while SNES mode is planned around sample slots, ADSR envelopes, echo, and channel budgeting.",
    tags: ["NES APU", "SNES SPC", "channel budgets"]
  },
  {
    icon: Braces,
    title: "Deterministic Macro Language",
    body: "Every generated melody, rhythm, row, fill, and track layout is created from explicit script commands and seeds so the same input produces the same score.",
    tags: ["seeded", "editable", "inspectable"]
  },
  {
    icon: Route,
    title: "REAPER Project Assembly",
    body: "Scripts compile into named tracks, regions, MIDI clips, score layers, instrument labels, and project metadata ready for a DAW workflow.",
    tags: ["RPP", "MIDI", "regions"]
  },
  {
    icon: Bot,
    title: "AI as a Script Partner",
    body: "AI agents translate natural language into macro scripts, revise isolated sections, and explain transformations without becoming the source of truth.",
    tags: ["agent prompts", "diffable", "human review"]
  },
  {
    icon: SlidersHorizontal,
    title: "Manual Editing Surface",
    body: "Generated events remain plain musical objects, so composers can move one strange note, reroll one phrase, or keep a track frozen.",
    tags: ["note editor", "freeze", "reroll"]
  },
  {
    icon: Library,
    title: "Trope and Instrument Library",
    body: "Reusable menus cover arpeggio shimmer, boss ostinatos, walking triangle bass, noise fills, JRPG echo pads, and serial pointillism.",
    tags: ["tropes", "presets", "palettes"]
  }
];

const glossary = [
  ["project", "Top-level block that names the composition and contains every setting, section, track, row, and generator instruction."],
  ["platform", "The target sound model. The prototype accepts nes and snes; NES currently has the deeper deterministic behavior."],
  ["section", "A named range of bars with a trope and energy label. Sections become REAPER regions."],
  ["track", "A musical layer with a role and instrument binding, such as melody on pulse 1 or percussion on noise."],
  ["row", "A pitch-class collection for serial and atonal procedures. Rows can drive melody, inversion, and retrograde bass."],
  ["generate", "A deterministic instruction that creates events for one musical role using a named style and optional density."],
  ["seed", "A number that locks generated choices. Change it to get a variation; keep it to reproduce the same output."],
  ["trope", "A named musical behavior such as heroic, pointillist, dungeon, overworld, or serial."],
  ["instrument", "A chip sound declaration, such as nes.pulse(width: 12.5), nes.triangle, or snes.sample(name: strings)."],
  ["export", "Planned block for build targets such as reaper_project, midi, stems, MusicXML, and score sheets."]
];

const commandReference = [
  ["tempo <number>", "Sets beats per minute for generated MIDI timing and REAPER project tempo."],
  ["meter <n>/<d>", "Documents the score meter. Current event placement is quarter-note based; full meter math is planned."],
  ["key <root> <mode>", "Chooses tonal pitch material for non-serial generators, such as D minor or A major."],
  ["section \"Name\" bars a..b", "Creates a named arrangement span. Trope and energy labels steer generator behavior."],
  ["track \"Name\" role <role>", "Creates a musical layer. Current roles are melody, countermelody, bass, harmony, percussion, and fx."],
  ["instrument nes.pulse(...)", "Binds a track to a chip-style sound declaration for export labels and future synth rendering."],
  ["row [notes]", "Defines pitch classes for serial procedures, inversion, and retrograde-derived material."],
  ["generate <role> style <style>", "Runs a deterministic generator for a role. Styles currently include twelve_tone, mario_like, triangle_octaves, retrograde_row, and sparse_noise."]
];

const workflowSteps = [
  "Draft or paste a macro script.",
  "Compile it into deterministic tracks, sections, and note events.",
  "Inspect the piano-roll preview and track labels.",
  "Move or replace individual events without losing the script concept.",
  "Export macro text, MIDI, or a starter REAPER project.",
  "Ask an AI agent for a targeted script patch when you want a revision."
];

const agentTips = [
  "Ask the agent to produce macro script first, then compile it. Avoid asking for opaque audio as the primary artifact.",
  "Name the target platform, channel strictness, mood, form, references, and which details the agent may decide.",
  "Request small edits by section and track: for example, make Pulse Alto less jumpy in Act II while preserving the row.",
  "Keep seeds when you like the architecture. Change seeds only when you want a new deterministic variation.",
  "Tell the agent which layers are frozen before rerolling a section, so manual edits are preserved.",
  "Ask for comments in the macro when the script uses unusual serial, counterpoint, or transformation rules."
];

function scriptFromPrompt(prompt: string) {
  const lower = prompt.toLowerCase();
  if (lower.includes("opera") || lower.includes("berg") || lower.includes("webern") || lower.includes("atonal")) {
    return exampleScripts.atonalOpera;
  }
  if (lower.includes("ice") || lower.includes("dungeon")) {
    return `project "Ice Key Catacomb" {
  platform nes
  tempo 112
  meter 3/4
  key F# minor
  seed 77

  section "Glass Door" bars 1..12 trope pointillist energy sparse
  section "Frozen Loop" bars 13..28 trope dungeon energy medium

  track "Pulse 1 Frost Lead" role melody instrument nes.pulse(width: 12.5, vibrato: slow)
  track "Pulse 2 Crystal Echo" role countermelody instrument nes.pulse(width: 25, duty_sweep: subtle)
  track "Triangle Pedal" role bass instrument nes.triangle(register: low)
  track "Noise Ice Ticks" role percussion instrument nes.noise(style: thin)

  generate melody style mario_like density sparse
  generate bass style triangle_octaves
  generate drums style sparse_noise
  generate countermelody style thirds_and_calls
}`;
  }
  return exampleScripts.overworld;
}

function MiniPianoRoll({ events }: { events: NoteEvent[] }) {
  const visible = events.slice(0, 180);
  const minMidi = Math.min(...visible.map((event) => event.midi), 36);
  const maxMidi = Math.max(...visible.map((event) => event.midi), 84);
  const span = Math.max(1, maxMidi - minMidi);
  const maxBar = Math.max(...visible.map((event) => event.bar), 8);

  return (
    <div className="pianoRoll" aria-label="Compiled note preview">
      {visible.map((event) => (
        <span
          key={event.id}
          className={`noteBlock ${event.layer}`}
          title={`${event.layer}: ${event.note} bar ${event.bar}`}
          style={{
            left: `${(((event.bar - 1) * 4 + event.beat - 1) / (maxBar * 4)) * 100}%`,
            bottom: `${((event.midi - minMidi) / span) * 86 + 4}%`,
            width: `${Math.max(1.2, event.duration * 2.2)}%`
          }}
        />
      ))}
    </div>
  );
}

function MockSequencer() {
  return (
    <div className="mockWindow">
      <div className="mockToolbar">
        <span>Pattern A</span>
        <button aria-label="Play mock sequence"><Play size={14} /></button>
        <button aria-label="Open mock layer tools"><Layers3 size={14} /></button>
      </div>
      <div className="mockGrid">
        {Array.from({ length: 96 }, (_, index) => (
          <i key={index} className={index % 11 === 0 || index % 17 === 0 ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}

function MockMixer() {
  const tracks = ["Pulse Lead", "Pulse Alto", "Triangle", "Noise", "DPCM"];
  return (
    <div className="mockWindow mixerMock">
      {tracks.map((track, index) => (
        <div className="fader" key={track}>
          <span>{track}</span>
          <b style={{ height: `${48 + index * 9}px` }} />
          <small>{index === 4 ? "sample" : "chip"}</small>
        </div>
      ))}
    </div>
  );
}

function MockMacroAssistant() {
  return (
    <div className="mockWindow assistantMock">
      <p>make Act II more Webern, preserve the soprano row</p>
      <pre>{`patch section "Act II Coin Aria" {
  freeze "Pulse Soprano"
  transform "Pulse Alto" invert around C5
  density pointillist sparse
}`}</pre>
    </div>
  );
}

function AppNav({ active, setActive }: { active: View; setActive: (view: View) => void }) {
  return (
    <nav className="appNav" aria-label="ChipScribe sections">
      {views.map((view) => (
        <button key={view.id} className={active === view.id ? "active" : ""} onClick={() => setActive(view.id)}>
          {view.label}
        </button>
      ))}
    </nav>
  );
}

export function App() {
  const [activeView, setActiveView] = useState<View>("studio");
  const [script, setScript] = useState(exampleScripts.atonalOpera);
  const [prompt, setPrompt] = useState(nlExamples[0]);
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null);
  const [editMidi, setEditMidi] = useState(72);
  const project = useMemo(() => compileScript(script), [script]);
  const allEvents = project.tracks.flatMap((track) => track.events);
  const chosenEvent = allEvents.find((event) => event.id === selectedEvent) ?? allEvents[0];

  const editedProject = chosenEvent && selectedEvent ? updateEvent(project, selectedEvent, { midi: editMidi }) : project;
  const previewEvents = selectedEvent ? editedProject.tracks.flatMap((track) => track.events) : allEvents;

  function applyPrompt() {
    setScript(scriptFromPrompt(prompt));
    setSelectedEvent(null);
  }

  function insertSnippet(snippet: string) {
    setScript((current) => current.replace(/\n}$/, `${snippet}\n}`));
  }

  function exportMacro() {
    downloadText(`${project.title.replace(/\s+/g, "_")}.chipscribe.txt`, script);
  }

  function exportRpp() {
    downloadText(`${project.title.replace(/\s+/g, "_")}.rpp`, makeReaperProject(editedProject));
  }

  function exportMidi() {
    downloadMidi(`${project.title.replace(/\s+/g, "_")}.mid`, makeMidi(editedProject));
  }

  return (
    <main>
      <section className="heroBand">
        <div>
          <p className="eyebrow">ChipScribe design system and prototype</p>
          <h1>Deterministic chiptune composition tools for macro scores, AI-assisted scripts, and REAPER projects</h1>
        </div>
        <div className="heroStats">
          <span>{project.platform.toUpperCase()}</span>
          <span>{project.tempo} BPM</span>
          <span>{projectSummary(project).split(", ")[2]}</span>
        </div>
      </section>

      <AppNav active={activeView} setActive={setActiveView} />

      {activeView === "studio" && (
        <>
          <section className="workbench">
            <aside className="panel promptPanel">
              <div className="panelTitle">
                <Bot size={18} />
                <h2>AI Translator</h2>
              </div>
              <textarea
                className="promptBox"
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                aria-label="Natural language composition prompt"
              />
              <button className="primary" onClick={applyPrompt}>
                <Wand2 size={18} />
                Draft Macro
              </button>
              <div className="exampleList">
                {nlExamples.map((example) => (
                  <button key={example} onClick={() => setPrompt(example)}>
                    {example}
                  </button>
                ))}
              </div>
            </aside>

            <section className="panel editorPanel">
              <div className="panelTitle">
                <Music2 size={18} />
                <h2>Macro Score</h2>
                <span>{projectSummary(project)}</span>
              </div>
              <textarea
                className="codeBox"
                value={script}
                spellCheck={false}
                onChange={(event) => setScript(event.target.value)}
                aria-label="ChipScribe macro language editor"
              />
              <div className="snippetRow">
                {tropeSnippets.map((trope) => (
                  <button key={trope.name} onClick={() => insertSnippet(trope.script)}>
                    <Sparkles size={15} />
                    {trope.name}
                  </button>
                ))}
              </div>
            </section>
          </section>

          <section className="lowerGrid">
            <section className="panel">
              <div className="panelTitle">
                <Play size={18} />
                <h2>Compiled Arrangement</h2>
              </div>
              <MiniPianoRoll events={previewEvents} />
              <div className="trackList">
                {editedProject.tracks.map((track) => (
                  <div className="trackRow" key={track.id}>
                    <strong>{track.name}</strong>
                    <span>{track.role}</span>
                    <small>{track.instrument}</small>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel">
              <div className="panelTitle">
                <SlidersHorizontal size={18} />
                <h2>Event Editor and Export</h2>
              </div>
              <div className="eventControls">
                <select
                  value={selectedEvent ?? chosenEvent?.id ?? ""}
                  onChange={(event) => {
                    setSelectedEvent(event.target.value);
                    const next = allEvents.find((item) => item.id === event.target.value);
                    if (next) setEditMidi(next.midi);
                  }}
                  aria-label="Select note event"
                >
                  {allEvents.slice(0, 120).map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.layer} bar {event.bar} beat {event.beat}: {event.note}
                    </option>
                  ))}
                </select>
                <label>
                  MIDI note
                  <input
                    type="range"
                    min="36"
                    max="96"
                    value={editMidi}
                    onChange={(event) => setEditMidi(Number(event.target.value))}
                  />
                </label>
                <output>{editMidi}</output>
              </div>
              <div className="exportGrid">
                <button onClick={exportMacro}>
                  <Save size={17} />
                  Macro
                </button>
                <button onClick={exportMidi}>
                  <FileAudio size={17} />
                  MIDI
                </button>
                <button onClick={exportRpp}>
                  <Download size={17} />
                  REAPER
                </button>
                <button onClick={() => setScript(exampleScripts.atonalOpera)}>
                  <RefreshCw size={17} />
                  Reset
                </button>
              </div>
              <div className="diagnostics">
                {project.diagnostics.length ? project.diagnostics.map((item) => <p key={item}>{item}</p>) : <p>Compiler ready. All generated events are deterministic from the current seed.</p>}
              </div>
            </section>
          </section>
        </>
      )}

      {activeView === "features" && (
        <section className="featureGrid">
          {featureGroups.map((feature) => {
            const Icon = feature.icon;
            return (
              <article className="featureCard" key={feature.title}>
                <Icon size={24} />
                <h2>{feature.title}</h2>
                <p>{feature.body}</p>
                <div className="tagRow">
                  {feature.tags.map((tag) => <span key={tag}>{tag}</span>)}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {activeView === "mockups" && (
        <section className="mockupGrid">
          <article className="panel showcasePanel">
            <div className="panelTitle">
              <ListMusic size={18} />
              <h2>Pattern Sequencer</h2>
            </div>
            <MockSequencer />
            <p>Layer-first pattern editing for pulse leads, triangle bass, noise percussion, DPCM accents, and future SNES sample channels.</p>
          </article>
          <article className="panel showcasePanel">
            <div className="panelTitle">
              <AudioWaveform size={18} />
              <h2>Chip Mixer</h2>
            </div>
            <MockMixer />
            <p>Track strips combine role labels, instrument fidelity settings, channel limits, send routing, and REAPER FX-chain targets.</p>
          </article>
          <article className="panel showcasePanel">
            <div className="panelTitle">
              <Bot size={18} />
              <h2>Macro Assistant</h2>
            </div>
            <MockMacroAssistant />
            <p>Agent edits are designed as readable patches, so a composer can approve, reject, or manually refine every musical decision.</p>
          </article>
          <article className="panel roadmapPanel">
            <div className="panelTitle">
              <Boxes size={18} />
              <h2>Planned Interfaces</h2>
            </div>
            <ul>
              <li>Score view with motif labels, dynamics lanes, and serial-row annotations.</li>
              <li>Trope browser for overworld, dungeon, boss, town, victory, aria, and transition gestures.</li>
              <li>Instrument designer for pulse width, vibrato, sweep, noise period, DPCM sample maps, and SNES ADSR.</li>
              <li>REAPER export inspector with tracks, regions, MIDI items, automation, routing, and render stems.</li>
            </ul>
          </article>
        </section>
      )}

      {activeView === "language" && (
        <section className="docsGrid">
          <article className="panel">
            <div className="panelTitle">
              <ClipboardList size={18} />
              <h2>Macro Language Glossary</h2>
            </div>
            <dl className="glossary">
              {glossary.map(([term, definition]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{definition}</dd>
                </div>
              ))}
            </dl>
          </article>
          <article className="panel">
            <div className="panelTitle">
              <Braces size={18} />
              <h2>Reference Pattern</h2>
            </div>
            <pre className="docCode">{`project "Title" {
  platform nes
  tempo 144
  meter 4/4
  key A minor
  seed 9001

  section "Loop A" bars 1..16 trope overworld energy high
  track "Pulse 1 Lead" role melody instrument nes.pulse(width: 12.5)
  track "Triangle Bass" role bass instrument nes.triangle

  row [C, F#, D, G#, E, Bb, F, B, Eb, A, Db, G]
  generate melody style twelve_tone density pointillist
  generate bass style retrograde_row
}`}</pre>
            <div className="tipStack">
              <p>Use one project block per composition.</p>
              <p>Prefer named sections before generators so exports can label the arrangement.</p>
              <p>Keep generated commands high-level, then edit individual events after compilation.</p>
            </div>
          </article>
          <article className="panel">
            <div className="panelTitle">
              <Library size={18} />
              <h2>Command Reference</h2>
            </div>
            <dl className="glossary">
              {commandReference.map(([term, definition]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{definition}</dd>
                </div>
              ))}
            </dl>
          </article>
          <article className="panel">
            <div className="panelTitle">
              <Route size={18} />
              <h2>Composition Workflow</h2>
            </div>
            <ol className="agentTips">
              {workflowSteps.map((step) => <li key={step}>{step}</li>)}
            </ol>
            <div className="diagnostics">
              <p>Current exports are prototype-grade: MIDI is useful for auditioning note data, and REAPER export creates readable project structure for iteration.</p>
            </div>
          </article>
        </section>
      )}

      {activeView === "agents" && (
        <section className="agentGrid">
          <article className="panel">
            <div className="panelTitle">
              <Bot size={18} />
              <h2>Tips for Working With AI Agents</h2>
            </div>
            <ol className="agentTips">
              {agentTips.map((tip) => <li key={tip}>{tip}</li>)}
            </ol>
          </article>
          <article className="panel">
            <div className="panelTitle">
              <Sparkles size={18} />
              <h2>Prompt Template</h2>
            </div>
            <pre className="docCode">{`Write a ChipScribe macro script.
Platform: NES strict mode.
Form: 24 bars, intro plus loop.
Mood: anxious comic opera.
References: Berg-like atonality, Webern pointillism, early platformer timbres.
Preserve: triangle bass register and row order.
Decide for me: tempo, percussion density, countermelody spacing.
Return: macro script plus a short explanation of each section.`}</pre>
          </article>
        </section>
      )}
    </main>
  );
}
