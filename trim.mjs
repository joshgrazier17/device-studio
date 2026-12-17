export const fps = 30;
export function sequencePlan(clips) {
  let total = 0;
  const cuts = clips.map((clip) => {
    const { frames, i, from, span } = clip;
    const offset = total;
    total += frames;
    return { offset, frames, i, from, span, clip };
  });
  return total ? { cuts, total } : null;
}

// Keep motion on the original shot's clock across cuts.
export function segmentOf(clip, first, last) {
  const start = clip.start + first / fps;
  return {
    ...clip,
    start,
    frames: last - first,
    from: clip.from + first,
    seconds: Math.min(clip.seconds - first / fps, (last - first) / fps),
  };
}
export function splitClip(clip, frame) {
  if (!Number.isInteger(frame) || frame <= 0 || frame >= clip.frames)
    return [clip];
  return [segmentOf(clip, 0, frame), segmentOf(clip, frame, clip.frames)];
}
