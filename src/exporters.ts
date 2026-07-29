import type { ProjectModel, Track } from "./musicEngine";

function vlq(value: number) {
  const bytes = [value & 0x7f];
  value >>= 7;
  while (value > 0) {
    bytes.unshift((value & 0x7f) | 0x80);
    value >>= 7;
  }
  return bytes;
}

function textBytes(text: string) {
  return [...text].map((char) => char.charCodeAt(0));
}

function writeNumber(bytes: number[], value: number, length: number) {
  for (let shift = (length - 1) * 8; shift >= 0; shift -= 8) {
    bytes.push((value >> shift) & 0xff);
  }
}

function chunk(type: string, data: number[]) {
  const bytes: number[] = [];
  bytes.push(...textBytes(type));
  writeNumber(bytes, data.length, 4);
  bytes.push(...data);
  return bytes;
}

function trackChunk(track: Track, tempo?: number) {
  const ppq = 480;
  const events: Array<{ tick: number; bytes: number[] }> = [];
  if (tempo) {
    const micros = Math.round(60000000 / tempo);
    events.push({ tick: 0, bytes: [0xff, 0x51, 0x03, (micros >> 16) & 0xff, (micros >> 8) & 0xff, micros & 0xff] });
  }
  events.push({ tick: 0, bytes: [0xff, 0x03, track.name.length, ...textBytes(track.name)] });

  const channel = track.role === "percussion" ? 9 : Math.abs(track.id.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0)) % 8;
  for (const event of track.events) {
    const tick = ((event.bar - 1) * 4 + (event.beat - 1)) * ppq;
    const note = Math.max(0, Math.min(127, event.midi));
    events.push({ tick, bytes: [0x90 + channel, note, Math.max(1, Math.min(127, event.velocity))] });
    events.push({ tick: tick + Math.max(60, Math.round(event.duration * ppq)), bytes: [0x80 + channel, note, 0] });
  }
  events.sort((a, b) => a.tick - b.tick);

  const data: number[] = [];
  let lastTick = 0;
  for (const event of events) {
    data.push(...vlq(Math.max(0, Math.round(event.tick - lastTick))));
    data.push(...event.bytes);
    lastTick = event.tick;
  }
  data.push(0x00, 0xff, 0x2f, 0x00);
  return chunk("MTrk", data);
}

export function makeMidi(project: ProjectModel) {
  const header: number[] = [];
  writeNumber(header, 1, 2);
  writeNumber(header, project.tracks.length, 2);
  writeNumber(header, 480, 2);
  const bytes = [...chunk("MThd", header)];
  project.tracks.forEach((track, index) => bytes.push(...trackChunk(track, index === 0 ? project.tempo : undefined)));
  return new Uint8Array(bytes);
}

export function makeReaperProject(project: ProjectModel) {
  const lines = [
    "<REAPER_PROJECT 0.1 \"6.0\" 168",
    `  RIPPLE 0`,
    `  TEMPO ${project.tempo} 4 4`,
    `  MARKER 1 0 "${project.title}" 0 0 1 B {00000000-0000-0000-0000-000000000001}`
  ];

  for (const section of project.sections) {
    const start = (section.startBar - 1) * 4 * (60 / project.tempo);
    const end = (section.startBar + section.bars - 1) * 4 * (60 / project.tempo);
    lines.push(`  REGION ${section.startBar} ${start.toFixed(3)} ${end.toFixed(3)} "${section.name} - ${section.trope}" 0 0`);
  }

  project.tracks.forEach((track, trackIndex) => {
    lines.push("  <TRACK");
    lines.push(`    NAME "${track.name}"`);
    lines.push(`    MUTESOLO 0 0 0`);
    lines.push(`    PEAKCOL 16576`);
    lines.push(`    <ITEM`);
    lines.push(`      POSITION 0`);
    lines.push(`      LENGTH ${Math.max(4, project.sections.reduce((max, section) => Math.max(max, section.startBar + section.bars - 1), 1) * 4 * (60 / project.tempo)).toFixed(3)}`);
    lines.push(`      NAME "${track.role}: ${track.instrument}"`);
    lines.push(`      <SOURCE MIDI`);
    lines.push(`        HASDATA 1 960 QN`);
    lines.push(`        CCINTERP 32`);
    lines.push(`        POOLGUID {00000000-0000-0000-0000-${String(trackIndex + 1).padStart(12, "0")}}`);
    for (const event of track.events.slice(0, 280)) {
      const qn = ((event.bar - 1) * 4 + (event.beat - 1)).toFixed(3);
      lines.push(`        E ${qn} 90 ${event.midi.toString(16).padStart(2, "0")} ${event.velocity.toString(16).padStart(2, "0")} ; ${event.note}`);
    }
    lines.push(`      >`);
    lines.push(`    >`);
    lines.push("  >");
  });

  lines.push(">");
  return lines.join("\n");
}

export function downloadText(name: string, text: string) {
  const blob = new Blob([text], { type: "text/plain" });
  downloadBlob(name, blob);
}

export function downloadMidi(name: string, data: Uint8Array) {
  const bytes = new ArrayBuffer(data.byteLength);
  new Uint8Array(bytes).set(data);
  downloadBlob(name, new Blob([bytes], { type: "audio/midi" }));
}

function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}
