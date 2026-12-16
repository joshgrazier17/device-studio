import { trimControls } from "./trim";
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
    previewClip(j);
    list.children[j]?.scrollIntoView({ block: "nearest" });
  }
  function previewClip(j, atEnd = false) {
    refresh();
    const current = plan();
    const cut = current?.cuts[j];
    if (cut)
      focus((cut.offset + (atEnd ? cut.frames - 1 : 0) + 1e-7) / current.total);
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
      trimControls(row, clip, j + 1, (atEnd) => previewClip(j, atEnd));
      list.append(row);
    });
  }
  async function add(files, shot) {
    if (loading || !files.length) return;
    if (shot !== undefined) {
      const j = clips.findIndex((c) => c.file === files[0]);
      if (j >= 0) {
        loaded();
        change(j);
        return;
      }
    }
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
          file,
          name: file.name,
          media,
          i: shot ?? initialShot(clips.length + added.length),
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
        clip.seconds =
          shot === undefined ? Math.min(3, media.duration) : media.duration;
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
    if (shot !== undefined) change(clips.length - 1);
  }
  input.onchange = () => {
    add([...input.files]);
    input.value = "";
  };
  document.getElementById("addClips").onclick = () => input.click();
  return { plan, add, render };
}
