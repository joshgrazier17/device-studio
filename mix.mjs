export function randomMix(total, pace, lengths, previous) {
  const cuts = [];
  let bag = [],
    offset = 0;
  while (offset < total) {
    if (!bag.length) bag = lengths.map((_, i) => i);
    const avoid = cuts.at(-1)?.i ?? previous;
    const choices = bag.filter((i) => i !== avoid);
    const i = choices[Math.floor(Math.random() * choices.length)];
    bag.splice(bag.indexOf(i), 1);
    const span = lengths[i];
    const remaining = total - offset;
    const target = Math.min(
      span,
      Math.round(pace * (0.8 + 0.4 * Math.random())),
    );
    const frames = Math.min(
      remaining,
      offset === 0 ? Math.floor(total / 2) : remaining,
      remaining <= target * 1.3 && remaining <= span
        ? remaining
        : remaining - target < Math.min(15, target / 2)
          ? Math.ceil(remaining / 2)
          : target,
    );
    const from = Math.floor(Math.random() * (span - frames + 1));
    cuts.push({ i, offset, frames, from, span });
    offset += frames;
  }
  return { total, cuts };
}
