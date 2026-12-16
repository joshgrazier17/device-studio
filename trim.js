// Both endpoints refer to the original file. The end is exclusive.
export function trimControls(row, clip, number, preview) {
  const duration = clip.media.duration;
  const minimum = Math.min(duration, 0.1);
  const fields = {};
  const rail = document.createElement("div");
  rail.className = "trim";
  const bar = document.createElement("div");
  rail.append(bar);
  const end = () => clip.start + clip.seconds;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function update(key, value) {
    const last = end();
    if (key === "Start") {
      clip.start = clamp(value, 0, Math.max(0, last - minimum));
      clip.seconds = last - clip.start;
    } else {
      const length = key === "End" ? value - clip.start : value;
      clip.seconds = clamp(length, minimum, duration - clip.start);
    }
    sync();
    preview(key !== "Start");
  }
  for (const key of ["Start", "End", "Length"]) {
    const label = document.createElement("label");
    label.textContent = key + " (s)";
    const box = document.createElement("input");
    box.type = "number";
    box.step = "any";
    box.onchange = () =>
      Number.isFinite(box.valueAsNumber)
        ? update(key, box.valueAsNumber)
        : sync();
    box.onkeydown = (e) => {
      if (e.key === "Enter") box.blur();
    };
    label.append(box);
    row.append(label);
    fields[key] = { box };
    if (key === "Length") continue;

    const handle = document.createElement("input");
    handle.type = "range";
    handle.min = 0;
    handle.max = duration;
    handle.step = "0.001";
    handle.ariaLabel = key + " of clip " + number;
    handle.oninput = () => update(key, handle.valueAsNumber);
    handle.onkeydown = (e) => {
      const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[
        e.key
      ];
      if (!dir) return;
      e.preventDefault();
      update(
        key,
        (key === "Start" ? clip.start : end()) +
          dir * (e.shiftKey ? 1 : 1 / 30),
      );
    };
    fields[key].handle = handle;
    rail.append(handle);
  }
  function sync() {
    const bounds = {
      Start: [clip.start, 0, end() - minimum],
      End: [end(), clip.start + minimum, duration],
      Length: [clip.seconds, minimum, duration - clip.start],
    };
    for (const [key, { box, handle }] of Object.entries(fields)) {
      const [value, min, max] = bounds[key];
      box.min = +min.toFixed(3);
      box.max = +max.toFixed(3);
      box.value = +value.toFixed(3);
      if (handle) {
        handle.value = value;
        handle.ariaValueText = box.value + " seconds";
        bar.style.setProperty(
          "--" + key.toLowerCase(),
          (100 * value) / duration + "%",
        );
      }
    }
    reset.disabled = clip.start === 0 && clip.seconds === duration;
  }
  const footer = document.createElement("div");
  const time = document.createElement("span");
  time.textContent = "Source · " + +duration.toFixed(3) + "s";
  const reset = document.createElement("button");
  reset.className = "plain full-clip";
  reset.textContent = "Use full clip";
  reset.onclick = () => {
    clip.start = 0;
    clip.seconds = duration;
    sync();
    preview(false);
  };
  footer.append(time, reset);
  row.append(rail, footer);
  sync();
}
