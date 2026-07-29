export type Platform = "nes" | "snes";
export type TrackRole = "melody" | "countermelody" | "bass" | "harmony" | "percussion" | "fx";

export type NoteEvent = {
  id: string;
  bar: number;
  beat: number;
  duration: number;
  note: string;
  midi: number;
  velocity: number;
  layer: string;
  instrument: string;
};

export type Track = {
  id: string;
  name: string;
  role: TrackRole;
  instrument: string;
  events: NoteEvent[];
};

export type Section = {
  name: string;
  startBar: number;
  bars: number;
  trope: string;
};

export type ProjectModel = {
  title: string;
  platform: Platform;
  tempo: number;
  meter: string;
  seed: number;
  key: string;
  sections: Section[];
  tracks: Track[];
  diagnostics: string[];
};

export const exampleScripts = {
  overworld: `project "Clockwork Overworld" {
  platform nes
  tempo 152
  meter 4/4
  key D minor
  seed 128

  section "Loop A" bars 1..16 trope overworld energy high
  section "Loop B" bars 17..32 trope heroic energy medium

  track "Pulse 1 Lead" role melody instrument nes.pulse(width: 12.5)
  track "Pulse 2 Harmony" role countermelody instrument nes.pulse(width: 25)
  track "Triangle Bass" role bass instrument nes.triangle
  track "Noise Kit" role percussion instrument nes.noise

  generate melody style mario_like density bright
  generate bass style triangle_octaves
  generate drums style smb3_shuffle
  generate countermelody style thirds_and_calls
}`,
  atonalOpera: `project "Atonal Mushroom Opera" {
  platform nes
  tempo 96
  meter 5/8
  key chromatic
  seed 42

  section "Act I Pipe Recitative" bars 1..12 trope pointillist energy sparse
  section "Act II Coin Aria" bars 13..24 trope serial energy volatile

  track "Pulse Soprano" role melody instrument nes.pulse(width: 12.5, vibrato: light)
  track "Pulse Alto" role countermelody instrument nes.pulse(width: 25, detune: -4c)
  track "Triangle Tenor" role bass instrument nes.triangle(register: mid)
  track "DPCM Bass Voice" role fx instrument nes.dpcm(sample_set: mario_vowels)
  track "Noise Stage" role percussion instrument nes.noise(style: smb3)

  row [C, F#, D, G#, E, Bb, F, B, Eb, A, Db, G]
  generate melody style twelve_tone density pointillist
  generate countermelody style inverted_row
  generate bass style retrograde_row
  generate drums style sparse_noise
}`
};

const noteOffsets: Record<string, number> = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11
};

const major = [0, 2, 4, 5, 7, 9, 11];
const minor = [0, 2, 3, 5, 7, 8, 10];

function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function midiToName(midi: number) {
  const names = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  return `${names[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

function parseRoot(key: string) {
  const match = key.match(/[A-G](?:#|b)?/);
  return match ? noteOffsets[match[0]] ?? 0 : 0;
}

function noteFromScale(key: string, degree: number, octave: number) {
  const scale = key.includes("minor") ? minor : major;
  const root = parseRoot(key);
  const wrapped = ((degree % scale.length) + scale.length) % scale.length;
  const octaves = Math.floor(degree / scale.length);
  return 12 * (octave + 1 + octaves) + root + scale[wrapped];
}

function parseQuoted(source: string, keyword: string) {
  const match = source.match(new RegExp(`${keyword}\\s+"([^"]+)"`, "i"));
  return match?.[1];
}

function parseNumber(source: string, keyword: string, fallback: number) {
  const match = source.match(new RegExp(`${keyword}\\s+(-?\\d+)`, "i"));
  return match ? Number(match[1]) : fallback;
}

function parseValue(source: string, keyword: string, fallback: string) {
  const match = source.match(new RegExp(`${keyword}\\s+([^\\n{}]+)`, "i"));
  return match ? match[1].trim() : fallback;
}

function parseSections(script: string): Section[] {
  const sections = [...script.matchAll(/section\s+"([^"]+)"\s+bars\s+(\d+)\.\.(\d+)(?:\s+trope\s+(\w+))?/gi)];
  return sections.map((match) => {
    const startBar = Number(match[2]);
    const endBar = Number(match[3]);
    return {
      name: match[1],
      startBar,
      bars: Math.max(1, endBar - startBar + 1),
      trope: match[4] ?? "custom"
    };
  });
}

function parseTracks(script: string): Track[] {
  const tracks = [...script.matchAll(/track\s+"([^"]+)"\s+role\s+(\w+)\s+instrument\s+([^\n]+)/gi)];
  const fallback: Track[] = [
    { id: "pulse-1", name: "Pulse 1 Lead", role: "melody", instrument: "nes.pulse(width: 12.5)", events: [] },
    { id: "pulse-2", name: "Pulse 2 Harmony", role: "countermelody", instrument: "nes.pulse(width: 25)", events: [] },
    { id: "triangle", name: "Triangle Bass", role: "bass", instrument: "nes.triangle", events: [] },
    { id: "noise", name: "Noise Kit", role: "percussion", instrument: "nes.noise", events: [] }
  ];

  if (!tracks.length) return fallback;
  return tracks.map((match, index) => ({
    id: `track-${index + 1}`,
    name: match[1],
    role: match[2] as TrackRole,
    instrument: match[3].trim(),
    events: []
  }));
}

function parseRow(script: string) {
  const match = script.match(/row\s+\[([^\]]+)\]/i);
  if (!match) return null;
  return match[1].split(",").map((part) => part.trim()).filter(Boolean);
}

function hasGenerate(script: string, role: string, style: string) {
  return new RegExp(`generate\\s+${role}\\s+style\\s+${style}`, "i").test(script);
}

function makeMelody(project: ProjectModel, track: Track, row: string[] | null, section: Section, rand: () => number) {
  const events: NoteEvent[] = [];
  const serial = hasGenerate(projectSource, "melody", "twelve_tone") || section.trope === "serial";
  const steps = serial && row ? row.map((n) => noteOffsets[n] ?? 0) : [0, 2, 4, 7, 9, 7, 4, 2];
  const density = section.trope === "pointillist" ? 2 : 4;

  for (let bar = section.startBar; bar < section.startBar + section.bars; bar += 1) {
    for (let beatIndex = 0; beatIndex < density; beatIndex += 1) {
      const idx = (bar * density + beatIndex) % steps.length;
      const octave = serial ? 5 + Math.floor(rand() * 2) : 5;
      const midi = serial ? 12 * (octave + 1) + steps[idx] : noteFromScale(project.key, steps[idx] + Math.floor(rand() * 2), octave);
      events.push({
        id: `${track.id}-${bar}-${beatIndex}`,
        bar,
        beat: 1 + beatIndex * (4 / density),
        duration: section.trope === "pointillist" ? 0.35 : 0.75,
        note: midiToName(midi),
        midi,
        velocity: 76 + Math.round(rand() * 24),
        layer: track.role,
        instrument: track.instrument
      });
    }
  }
  return events;
}

function makeCounter(project: ProjectModel, track: Track, row: string[] | null, section: Section, rand: () => number) {
  const source = row ? row.map((n) => 11 - (noteOffsets[n] ?? 0)) : [4, 2, 0, 5, 7, 5, 2, 0];
  const events: NoteEvent[] = [];
  for (let bar = section.startBar; bar < section.startBar + section.bars; bar += 1) {
    const midi = row ? 72 + source[bar % source.length] : noteFromScale(project.key, source[bar % source.length], 4);
    events.push({
      id: `${track.id}-${bar}`,
      bar,
      beat: 2,
      duration: 1.5,
      note: midiToName(midi),
      midi,
      velocity: 58 + Math.round(rand() * 18),
      layer: track.role,
      instrument: track.instrument
    });
  }
  return events;
}

function makeBass(project: ProjectModel, track: Track, row: string[] | null, section: Section) {
  const events: NoteEvent[] = [];
  const source = row ? [...row].reverse().map((n) => noteOffsets[n] ?? 0) : [0, 0, 4, 4, 5, 5, 3, 3];
  for (let bar = section.startBar; bar < section.startBar + section.bars; bar += 1) {
    for (const beat of [1, 3]) {
      const midi = row ? 48 + source[(bar + beat) % source.length] : noteFromScale(project.key, source[(bar + beat) % source.length], 2);
      events.push({
        id: `${track.id}-${bar}-${beat}`,
        bar,
        beat,
        duration: 1,
        note: midiToName(midi),
        midi,
        velocity: 82,
        layer: track.role,
        instrument: track.instrument
      });
    }
  }
  return events;
}

function makeDrums(track: Track, section: Section) {
  const events: NoteEvent[] = [];
  for (let bar = section.startBar; bar < section.startBar + section.bars; bar += 1) {
    const beats = section.trope === "pointillist" ? [1, 2.5, 4] : [1, 2, 3, 4];
    beats.forEach((beat, index) => {
      const midi = index % 2 === 0 ? 38 : 42;
      events.push({
        id: `${track.id}-${bar}-${beat}`,
        bar,
        beat,
        duration: 0.2,
        note: midi === 38 ? "Noise Snare" : "Noise Hat",
        midi,
        velocity: index % 2 === 0 ? 94 : 62,
        layer: track.role,
        instrument: track.instrument
      });
    });
  }
  return events;
}

let projectSource = "";

export function compileScript(script: string): ProjectModel {
  projectSource = script;
  const diagnostics: string[] = [];
  const title = parseQuoted(script, "project") ?? "Untitled ChipScore";
  const platform = parseValue(script, "platform", "nes").startsWith("snes") ? "snes" : "nes";
  const tempo = parseNumber(script, "tempo", 120);
  const meter = parseValue(script, "meter", "4/4");
  const key = parseValue(script, "key", "C major");
  const seed = parseNumber(script, "seed", 1);
  const sections = parseSections(script);
  const tracks = parseTracks(script);
  const row = parseRow(script);
  const project: ProjectModel = { title, platform, tempo, meter, key, seed, sections, tracks, diagnostics };
  const rand = rng(seed);

  if (!sections.length) {
    project.sections.push({ name: "Loop A", startBar: 1, bars: 16, trope: "custom" });
    diagnostics.push("No section declarations found. Created a default 16-bar Loop A.");
  }

  if (platform === "nes" && tracks.length > 5) {
    diagnostics.push("NES mode usually has 5 channels. Extra tracks will export, but they exceed the strict APU model.");
  }

  for (const section of project.sections) {
    for (const track of project.tracks) {
      if (track.role === "melody") track.events.push(...makeMelody(project, track, row, section, rand));
      if (track.role === "countermelody" || track.role === "harmony") track.events.push(...makeCounter(project, track, row, section, rand));
      if (track.role === "bass") track.events.push(...makeBass(project, track, row, section));
      if (track.role === "percussion") track.events.push(...makeDrums(track, section));
      if (track.role === "fx") track.events.push(...makeCounter(project, track, row, section, rand).filter((_, i) => i % 3 === 0));
    }
  }

  return project;
}

export function updateEvent(project: ProjectModel, eventId: string, patch: Partial<NoteEvent>) {
  return {
    ...project,
    tracks: project.tracks.map((track) => ({
      ...track,
      events: track.events.map((event) => {
        if (event.id !== eventId) return event;
        const midi = patch.midi ?? event.midi;
        return { ...event, ...patch, midi, note: patch.midi ? midiToName(patch.midi) : patch.note ?? event.note };
      })
    }))
  };
}

export function projectSummary(project: ProjectModel) {
  const notes = project.tracks.reduce((count, track) => count + track.events.length, 0);
  return `${project.sections.length} sections, ${project.tracks.length} tracks, ${notes} editable events`;
}
