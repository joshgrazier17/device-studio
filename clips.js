export function clipEditor({ shots, initialShot, refresh, focus, loaded }) {
  const list = document.getElementById("clipRows");
  const input = document.getElementById("clipFiles");
  const clips = [];
  let loading = false;
  function plan() {
    let total = 0;
    const cuts = clips.map((clip) => {
      const frames = Math.max(1, Math.round(clip.seconds * 30));
      const cut = { offset: total, frames, i: clip.i, clip };
      total += frames;
      return cut;
    });
    return total ? { cuts, total } : null;
  }
  function change(j) {
    render();
    refresh();
    const current = plan();
    if (current && current.cuts[j])
      focus(current.cuts[j].offset / current.total);
  }
  function release(clip) {
    clip.media.pause();
    URL.revokeObjectURL(clip.media.src);
    clip.media.removeAttribute("src");
    clip.media.load();
  }
  function render() {
    list.replaceChildren();
    clips.forEach((clip, j) => {
      const row = document.createElement("div");
      const title = document.createElement("span");
      title.textContent = j + 1 + " · " + clip.name;
      title.title = clip.name;
      const heading = document.createElement("div");
      heading.append(title);
      row.append(heading);
      function button(text, label, action, disabled = false) {
        const b = document.createElement("button");
        b.textContent = text;
        b.title = label;
        b.ariaLabel = label + " " + (j + 1);
        b.onclick = action;
        b.disabled = disabled;
        heading.append(b);
      }
      for (const dir of [-1, 1])
        button(
          dir < 0 ? "↑" : "↓",
          dir < 0 ? "Move earlier" : "Move later",
          () => {
            clips.splice(j, 1);
            clips.splice(j + dir, 0, clip);
            change(j + dir);
          },
          !clips[j + dir],
        );
      button("×", "Remove clip", () => {
        clips.splice(j, 1);
        change(Math.max(0, j - 1));
        release(clip);
      });
      const select = document.createElement("select");
      select.ariaLabel = "Angle for clip " + (j + 1);
      shots().forEach(([name], i) => select.add(new Option(name, i)));
      select.value = clip.i;
      select.onchange = () => {
        clip.i = Number(select.value);
        change(j);
      };
      row.append(select);
      for (const [key, label, max] of [
        ["start", "Start", Math.max(0, clip.media.duration - 0.1)],
        ["seconds", "Length", clip.media.duration - clip.start],
      ]) {
        const field = document.createElement("label");
        field.textContent = label + " (s)";
        const box = document.createElement("input");
        box.type = "number";
        box.min = key === "start" ? 0 : Math.min(0.1, max);
        box.max = max;
        box.step = "any";
        box.value = +clip[key].toFixed(3);
        box.onchange = () => {
          clip[key] = Math.min(max, Math.max(+box.min, box.valueAsNumber || 0));
          clip.seconds = Math.min(
            clip.seconds,
            clip.media.duration - clip.start,
          );
          change(j);
        };
        field.append(box);
        row.append(field);
      }
      list.append(row);
    });
  }
  async function add(files) {
    if (loading || !files.length) return;
    loading = true;
    const added = [];
    const button = document.getElementById("addClips");
    button.disabled = true;
    button.textContent = "Loading…";
    const modal = document.getElementById("modal");
    const inside = modal.open;
    const controls = modal.querySelector(".export-grid");
    controls.inert = true;
    document.getElementById("exportBtn").disabled = true;
    try {
      for (const file of files) {
        if (!file.type.startsWith("video/"))
          throw Error("Select video files for the timeline.");
        const media = document.createElement("video");
        media.muted = media.playsInline = true;
        const clip = {
          name: file.name,
          media,
          i: initialShot(clips.length + added.length),
          start: 0,
        };
        added.push(clip);
        await new Promise((ok, fail) => {
          media.onloadeddata = ok;
          media.onerror = () => fail(Error("Could not decode " + file.name));
          media.src = URL.createObjectURL(file);
        });
        if (!Number.isFinite(media.duration) || media.duration <= 0)
          throw Error("Invalid video duration.");
        clip.seconds = Math.min(3, media.duration);
      }
    } catch (e) {
      added.forEach(release);
      alert(e.message);
      return;
    } finally {
      loading = false;
      button.disabled = false;
      button.textContent = "+ Add videos";
      controls.inert = false;
      document.getElementById("exportBtn").disabled = false;
    }
    if (inside && !modal.open) {
      added.forEach(release);
      return;
    }
    clips.push(...added);
    render();
    loaded();
  }
  input.onchange = () => {
    add([...input.files]);
    input.value = "";
  };
  document.getElementById("addClips").onclick = () => input.click();
  return { plan, add, render };
}
