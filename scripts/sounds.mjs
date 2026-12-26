// Computes the app's sounds from formulas and writes them to assets/sounds/. No recordings, no
// libraries, and the same bytes every time.
//
// Usage: node scripts/sounds.mjs [--check]
//   --check  write nothing; fail if a file differs from what this script makes, or is too loud or too quiet

import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';

const FOLDER = new URL('../assets/sounds/', import.meta.url);
// What Vega's audio runs at; anything else is converted on the device.
const RATE = 48_000;
// Silence at the end: the player reports the end before the last samples are out.
const TAIL_SECONDS = 0.15;
// Loudness of the loudest 50 ms, and the highest peak allowed, in dBFS.
const LOUDNESS = -25;
const LOUDNESS_TOLERANCE = 0.5;
const MAX_PEAK = -9;

// D major, in equal temperament (A4 = 440 Hz).
const NOTE = {F4: 349.23, A4: 440, D5: 587.33, A5: 880, D6: 1174.66};

/** `seconds` is the audible length. Each note is a soft sine that dies away. */
const SOUNDS = {
  // Two notes going up: under way.
  start: {
    // Short: a test server may be found within 200 ms, and then it is cut.
    seconds: 0.12,
    // Closing a player takes three times longer while the end of its file is near,
    // and the test waits for that. A server is usually found well within a second.
    tail: 0.88,
    notes: [
      {hz: NOTE.D5, at: 0, fade: 0.035, level: 0.8},
      {hz: NOTE.A5, at: 0.045, fade: 0.035, level: 1},
    ],
  },
  // An open chord, note by note: the answer is there.
  done: {
    seconds: 0.68,
    notes: [
      {hz: NOTE.D5, at: 0, fade: 0.2, level: 0.8},
      {hz: NOTE.A5, at: 0.09, fade: 0.2, level: 0.8},
      {hz: NOTE.D6, at: 0.18, fade: 0.18, level: 0.9},
    ],
  },
  // Two low notes going down: it didn't work out.
  error: {
    seconds: 0.38,
    notes: [
      {hz: NOTE.A4, at: 0, fade: 0.07, level: 0.9},
      {hz: NOTE.F4, at: 0.12, fade: 0.08, level: 1},
    ],
  },
};

const ATTACK_SECONDS = 0.008;
const FADE_OUT_SECONDS = 0.02;
/** A trace of the octave keeps a pure tone audible on small TV speakers. */
const OCTAVE_LEVEL = 0.12;

const toDb = (ratio) => 20 * Math.log10(ratio);
const rms = (samples) =>
  Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
const peak = (samples) =>
  samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0);

/** RMS of the loudest 50 ms. */
function loudest(samples) {
  const span = RATE / 20;
  const step = RATE / 200;
  let most = 0;
  for (let i = 0; i + span <= samples.length; i += step) {
    most = Math.max(most, rms(samples.subarray(i, i + span)));
  }
  return most;
}

/** 16-bit samples at the target loudness, with the silent tail. */
function render({seconds, tail = TAIL_SECONDS, notes}) {
  const out = new Float64Array(Math.round(seconds * RATE));
  for (const {hz, at, fade, level} of notes) {
    for (let i = Math.round(at * RATE); i < out.length; i++) {
      const t = i / RATE - at;
      const envelope = Math.min(1, t / ATTACK_SECONDS) * Math.exp(-t / fade);
      const phase = 2 * Math.PI * hz * t;
      out[i] +=
        level * envelope * (Math.sin(phase) + OCTAVE_LEVEL * Math.sin(2 * phase));
    }
  }
  // Ends at exactly zero, so nothing clicks.
  const fadeOut = Math.round(FADE_OUT_SECONDS * RATE);
  for (let i = 0; i < fadeOut; i++) {
    out[out.length - 1 - i] *= i / fadeOut;
  }
  const gain = 10 ** (LOUDNESS / 20) / loudest(out);
  const samples = new Int16Array(out.length + Math.round(tail * RATE));
  samples.set(out.map((x) => Math.round(x * gain * 32_767)));
  return samples;
}

class BitWriter {
  bytes = [];
  free = 0;

  put(value, count) {
    for (let i = count - 1; i >= 0; i--) {
      if (this.free === 0) {
        this.bytes.push(0);
        this.free = 8;
      }
      this.free -= 1;
      this.bytes[this.bytes.length - 1] |=
        Math.floor(value / 2 ** i) % 2 << this.free;
    }
    return this;
  }

  align() {
    this.free = 0;
    return this;
  }
}

/** FLAC's checksums: CRC-8 for frame headers, CRC-16 for whole frames. */
function crc(bytes, width, polynomial) {
  const top = 1 << (width - 1);
  const mask = (1 << width) - 1;
  let value = 0;
  for (const byte of bytes) {
    value ^= byte << (width - 8);
    for (let i = 0; i < 8; i++) {
      value = (value & top ? (value << 1) ^ polynomial : value << 1) & mask;
    }
  }
  return value;
}

const FLAC_BLOCK = 4096;

/** Mono 16-bit FLAC (RFC 9639): second-order fixed prediction, one Rice partition per frame. */
function encodeFlac(samples) {
  const file = new BitWriter().put(0x664c6143, 32); // "fLaC"
  // STREAMINFO, the last metadata block. Zeros mean "unknown": frame sizes and MD5.
  file.put(0x80, 8).put(34, 24).put(FLAC_BLOCK, 16).put(FLAC_BLOCK, 16);
  file.put(0, 24).put(0, 24).put(RATE, 20).put(0, 3).put(15, 5);
  file.put(samples.length, 36);
  for (let i = 0; i < 4; i++) {
    file.put(0, 32);
  }

  for (let start = 0; start < samples.length; start += FLAC_BLOCK) {
    const block = samples.subarray(start, start + FLAC_BLOCK);
    const frame = new BitWriter().put(0xfff8, 16);
    // 16-bit block size, 48 kHz, mono, 16 bits per sample, frame number, block size - 1.
    frame.put(0b0111, 4).put(0b1010, 4).put(0, 4).put(0b100, 3).put(0, 1);
    frame.put(start / FLAC_BLOCK, 8).put(block.length - 1, 16);
    frame.put(crc(frame.bytes, 8, 0x07), 8);
    frame.put(0b00010100, 8); // fixed predictor, order 2
    frame.put(block[0] & 0xffff, 16).put(block[1] & 0xffff, 16);

    const residuals = [];
    for (let i = 2; i < block.length; i++) {
      const miss = block[i] - 2 * block[i - 1] + block[i - 2];
      residuals.push(miss < 0 ? -2 * miss - 1 : 2 * miss);
    }
    const sizeWith = (rice) =>
      residuals.reduce((sum, r) => sum + Math.floor(r / 2 ** rice) + 1 + rice, 0);
    let rice = 0;
    for (let candidate = 1; candidate < 15; candidate++) {
      if (sizeWith(candidate) < sizeWith(rice)) {
        rice = candidate;
      }
    }
    frame.put(0, 2).put(0, 4).put(rice, 4);
    for (const r of residuals) {
      frame.put(1, Math.floor(r / 2 ** rice) + 1).put(r % 2 ** rice, rice);
    }
    frame.align();
    frame.put(crc(frame.bytes, 16, 0x8005), 16);
    for (const byte of frame.bytes) {
      file.bytes.push(byte);
    }
  }
  return Buffer.from(file.bytes);
}

const check = process.argv.includes('--check');
if (!check) {
  mkdirSync(FOLDER, {recursive: true});
}
console.log('| File | Length, ms | Bytes | Peak, dBFS | Loudest 50 ms, dBFS |');
console.log('| --- | --- | --- | --- | --- |');
for (const [name, sound] of Object.entries(SOUNDS)) {
  const samples = render(sound);
  const bytes = encodeFlac(samples);
  const file = new URL(`${name}.flac`, FOLDER);
  if (!check) {
    writeFileSync(file, bytes);
  } else if (!readFileSync(file).equals(bytes)) {
    throw new Error(`assets/sounds/${name}.flac differs; run pnpm run sounds`);
  }
  const audible = Float64Array.from(
    samples.subarray(0, Math.round(sound.seconds * RATE)),
    (x) => x / 32_768,
  );
  const peakDb = toDb(peak(audible));
  const loudestDb = toDb(loudest(audible));
  console.log(
    `| ${name}.flac | ${sound.seconds * 1000} | ${bytes.length} | ${peakDb.toFixed(1)} | ${loudestDb.toFixed(1)} |`,
  );
  if (
    peakDb > MAX_PEAK ||
    Math.abs(loudestDb - LOUDNESS) > LOUDNESS_TOLERANCE
  ) {
    throw new Error(`${name} is outside the loudness limits`);
  }
}
