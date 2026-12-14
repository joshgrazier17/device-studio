import {
  EncodedAudioPacketSource,
  EncodedPacket,
  canEncodeAudio,
} from "mediabunny";
const rate = 48000;
// Original stereo score with transients locked to edit points.
function score(cuts, duration) {
  const buffer = new AudioBuffer({
    sampleRate: rate,
    length: Math.round(duration * rate),
    numberOfChannels: 2,
  });
  const stereo = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const tau = Math.PI * 2;
  function tone(at, len, hz, amp, pan, kind) {
    const start = Math.round(at * rate);
    for (let i = 0; i < len * rate && i + start < buffer.length; i++) {
      const t = i / rate;
      const phase = tau * t * hz;
      const a =
        kind === 0
          ? Math.sin(phase + 33 * (1 - Math.exp(-t * 42))) * Math.exp(-t * 15)
          : kind === 1
            ? (Math.sin(phase) +
                0.22 * Math.sin(2.002 * phase) +
                0.09 * Math.sin(3.998 * phase)) *
              Math.exp(-t * 3.7) *
              Math.min(1, t * 130)
            : Math.sin(phase + 0.24 * Math.sin(phase * 1.001)) *
              Math.pow(Math.sin((Math.PI * t) / len), 2);
      const v = a * amp * Math.min(1, (len - t) * 28);
      stereo[0][i + start] += v * (1 - pan);
      stereo[1][i + start] += v * (1 + pan);
    }
  }
  const notes = [
    220, 261.626, 329.628, 391.995, 493.883, 523.251, 659.255, 783.991,
  ];
  for (let j = 0; j < duration * 4; j++) {
    const t = j / 4;
    if (j % 4 === 0) tone(t, 0.48, 48, 0.34, 0, 0);
    if (j % 8 === 0) {
      const n = [0, 1, 3, 2][(j / 8) % 4];
      tone(t, 2.4, notes[n] / 4, 0.17, 0, 2);
      for (let k = 0; k < 3; k++)
        tone(t, 2.8, notes[n + k * 2], 0.06, (k - 1) * 0.38, 2);
    }
    const f = notes[[0, 4, 2, 6, 3, 1, 5, 2][j % 8]];
    tone(t, 1.2, f, 0.075, j % 2 ? 0.32 : -0.32, 1);
    tone(t + 0.375, 1, f, 0.026, j % 2 ? -0.52 : 0.52, 1);
  }
  for (const [j, c] of cuts.entries()) {
    tone(c.offset / 30, 0.45, 58, 0.23, 0, 0);
    tone(c.offset / 30, 1.4, notes[(j * 2) % 7] * 2, 0.094, 0.15, 1);
  }
  return buffer;
}
let file, ctx, playing;
export async function loadMusic(f) {
  file = null;
  if (!f) return;
  ctx ??= new AudioContext({ sampleRate: rate });
  file = await ctx.decodeAudioData(await f.arrayBuffer());
}
export function music(plan, mode, gain) {
  if (mode === "off") return null;
  const duration = plan.total / 30;
  const src = mode === "score" ? score(plan.cuts, duration) : file;
  if (!src) throw Error("Choose an audio file first.");
  const buffer = new AudioBuffer({
    sampleRate: rate,
    numberOfChannels: 2,
    length: Math.round(duration * rate),
  });
  for (let ch = 0; ch < 2; ch++) {
    const a = src.getChannelData(ch % src.numberOfChannels),
      b = buffer.getChannelData(ch);
    for (let i = 0; i < b.length; i++)
      b[i] =
        Math.max(-1, Math.min(1, a[i % a.length] * gain)) *
        Math.min(1, i / 240, (b.length - i) / (rate * 0.35));
  }
  return buffer;
}
export function silence() {
  playing?.stop();
  playing = null;
}
export function listen(buffer, time) {
  if (!buffer) return;
  ctx ??= new AudioContext({ sampleRate: rate });
  ctx.resume();
  playing = ctx.createBufferSource();
  playing.buffer = buffer;
  playing.connect(ctx.destination);
  playing.start(0, time);
}
export async function encodeScore(buffer, duration) {
  if (!buffer) return null;
  const config = { sampleRate: rate, numberOfChannels: 2, bitrate: 192000 };
  if (!(await canEncodeAudio("aac", config)))
    throw Error(
      "AAC encoding unavailable. Choose Silent or use desktop Chrome.",
    );
  const packets = [];
  let meta, failed;
  const encoder = new AudioEncoder({
    output: (chunk, info) => {
      if (info?.decoderConfig) meta = info;
      packets.push(EncodedPacket.fromEncodedChunk(chunk));
    },
    error: (error) => (failed = error),
  });
  try {
    encoder.configure({ ...config, codec: "mp4a.40.2" });
    for (let k = 0; k < buffer.length; k += 8192) {
      const n = Math.min(8192, buffer.length - k),
        data = new Float32Array(2 * n);
      for (let ch = 0; ch < 2; ch++)
        data.set(buffer.getChannelData(ch).subarray(k, k + n), ch * n);
      const audio = new AudioData({
        format: "f32-planar",
        sampleRate: rate,
        numberOfChannels: 2,
        numberOfFrames: n,
        timestamp: Math.round((k * 1e6) / rate),
        data,
      });
      encoder.encode(audio);
      audio.close();
      if (encoder.encodeQueueSize > 24)
        await new Promise((r) => setTimeout(r, 5));
      if (failed) throw failed;
    }
    await encoder.flush();
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
  if (!packets.length) throw Error("No AAC samples returned.");
  const step = 1024 / rate;
  const frames = Math.ceil(duration / step);
  // Exclude priming packets while preserving the final partial frame.
  const start = Math.max(0, packets.length - frames - 1);
  const trimmed = packets
    .slice(start, start + frames)
    .map((packet, i) =>
      packet.clone({
        timestamp: i * step,
        duration: Math.min(step, duration - i * step),
      }),
    );
  return (out) => {
    const track = new EncodedAudioPacketSource("aac");
    out.addAudioTrack(track);
    let j = 0;
    return async (second) => {
      while (j < trimmed.length && trimmed[j].timestamp < second + 1) {
        await track.add(trimmed[j], j === 0 ? meta : undefined);
        j++;
      }
    };
  };
}
