import { fps, sequencePlan, splitClip, segmentOf } from "./trim.mjs";
const $ = (id) => document.getElementById(id);
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

function release(media) {
  media.pause();
  URL.revokeObjectURL(media.src);
  media.removeAttribute("src");
  media.load();
}

// Sample using a separate decoder so the thumbnails never seek the live preview.
async function filmstrip(source) {
  const video = document.createElement("video");
  video.muted = true;
  const canvas = document.createElement("canvas");
  const count = Math.min(20, Math.max(4, Math.ceil(source.media.duration * 2)));
  canvas.width = count * 100;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  try {
    video.src = source.media.src;
    for (let i = 0; i < count; i++) {
      if (!source.media.hasAttribute("src")) return;
      await new Promise((ok, fail) => {
        video.onseeked = ok;
        video.onerror = fail;
        video.currentTime = ((i + 0.5) * source.media.duration) / count;
      });
      const w = video.videoWidth,
        h = video.videoHeight,
        s = Math.min(w, h);
      ctx.drawImage(video, (w - s) / 2, (h - s) / 2, s, s, i * 100, 0, 100, 96);
    }
    source.strip = canvas.toDataURL("image/jpeg", 0.76);
  } catch {
    /* A poster is enough for codecs without random access. */
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}

export function clipEditor({ shots, initialShot, preview, changed, pause }) {
  const list = $("clipRows"),
    track = $("clipTrack"),
    input = $("clipFiles");
  const history = [],
    sources = new Set();
  let standalone = false,
    clips = [],
    plan = null,
    frame = 0,
    selected = 0,
    loading = false;
  const current = () => plan?.cuts[selected];
  function collect() {
    const keep = new Set(
      [clips, ...history.map((h) => h.clips)].flat().map((c) => c.source),
    );
    for (const source of sources)
      if (!keep.has(source)) {
        release(source.media);
        sources.delete(source);
      }
  }
  function remember() {
    history.push({ clips, frame });
    if (history.length > 25) history.shift();
  }
  function seek(value, playing = false) {
    if (!plan) return;
    frame = clamp(Math.round(value), 0, plan.total - 1);
    const j = plan.cuts.findIndex((c) => frame < c.offset + c.frames);
    const switched = selected !== j;
    selected = j;
    const cut = current();
    positionNeedle();
    $("splitClip").disabled = frame === cut.offset;
    $("earlier").disabled = !j;
    $("later").disabled = j === clips.length - 1;
    $("clipClock").textContent =
      (frame / fps).toFixed(2) + " / " + +(plan.total / fps).toFixed(2) + "s";
    if (switched || !list.children[j].classList.contains("active")) {
      Array.from(list.children).forEach((el, i) =>
        el.classList.toggle("active", i === j),
      );
    }
    preview(cut, frame, playing, switched);
  }
  function positionNeedle() {
    if (!plan || standalone) return;
    const el = list.children[selected],
      cut = current();
    const x =
      el.offsetLeft + (el.offsetWidth * (frame - cut.offset)) / cut.frames;
    $("needle").style.left = x + "px";
    const box = $("clipScroll");
    if (x < box.scrollLeft || x > box.scrollLeft + box.clientWidth - 2)
      box.scrollLeft = Math.max(0, x - box.clientWidth / 2);
  }
  new ResizeObserver(positionNeedle).observe(track);
  function scrub(value) {
    pause();
    seek(value);
  }
  function paint() {
    Array.from(list.children).forEach((el, j) => {
      const { source, start, seconds } = clips[j];
      const { strip, poster, media } = source;
      el.style.backgroundImage = 'url("' + (strip || poster) + '")';
      if (strip) {
        const duration = media.duration;
        el.style.backgroundSize = (100 * duration) / seconds + "% 100%";
        el.style.backgroundPosition =
          (100 * start) / (duration - seconds || 1) + "% center";
      }
    });
  }
  function render() {
    list.replaceChildren();
    for (const [i, clip] of clips.entries()) {
      const el = document.createElement("button");
      el.style.flex = clip.frames + " 0 0";
      el.title =
        clip.name +
        " · " +
        shots()[clip.i][0] +
        " · " +
        +(clip.frames / fps).toFixed(2) +
        "s";
      el.ariaLabel = "Clip " + (i + 1) + " · " + el.title;
      const name = document.createElement("span");
      name.textContent = clip.name;
      el.append(name);
      for (const side of ["left", "right"]) {
        const grip = document.createElement("i");
        grip.dataset.edge = side;
        grip.title = "Drag to trim";
        el.append(grip);
      }
      el.onclick = (e) => {
        if (!e.detail) scrub(plan.cuts[i].offset);
      };
      list.append(el);
    }
    track.style.minWidth = plan
      ? Math.max(48 * clips.length, Math.min(4800, plan.total * 1.2)) + "px"
      : "";
    paint();
  }
  function apply(next, at, save = true) {
    pause();
    if (save) remember();
    clips = next;
    plan = sequencePlan(clips);
    if (standalone) for (const s of sources) s.media.loop = false;
    standalone = false;
    $("clipMode").hidden = !plan;
    $("clipMode").textContent = "Shot only";
    $("undoClip").hidden = false;
    $("undoClip").disabled = !history.length;
    $("clipScroll").hidden = !plan;
    $("clipTools").hidden = !plan;
    $("timeline").classList.toggle("editing", !!plan);
    render();
    changed(!!plan);
    seek(at);
    collect();
  }
  function replace(parts, at) {
    apply(
      [...clips.slice(0, selected), ...parts, ...clips.slice(selected + 1)],
      at,
    );
  }
  function split() {
    if (!plan || frame === current().offset) return;
    replace(splitClip(current().clip, frame - current().offset), frame);
  }
  function remove() {
    if (!plan) return;
    replace([], current().offset);
  }
  function move(dir) {
    const to = selected + dir;
    if (!clips[to]) return;
    const next = clips.slice();
    [next[selected], next[to]] = [next[to], next[selected]];
    apply(next, sequencePlan(next).cuts[to].offset);
  }
  function undo() {
    const h = history.pop();
    if (h) apply(h.clips, h.frame, false);
  }
  function angle(i) {
    const cut = current();
    if (!cut) return;
    if (cut.i !== i)
      replace([{ ...cut.clip, i, from: 0, span: cut.frames }], cut.offset);
    else scrub(cut.offset);
  }
  $("clipMode").onclick = () => {
    pause();
    standalone = !standalone;
    current().clip.media.loop = standalone;
    $("clipMode").textContent = standalone ? "Timeline" : "Shot only";
    $("clipScroll").hidden =
      $("clipTools").hidden =
      $("undoClip").hidden =
        standalone;
    $("timeline").classList.toggle("editing", !standalone);
    changed(!standalone);
    if (!standalone) {
      render();
      seek(frame);
    }
  };
  $("earlier").onclick = () => move(-1);
  $("later").onclick = () => move(1);
  $("splitClip").onclick = split;
  $("deleteClip").onclick = remove;
  $("undoClip").onclick = undo;
  let drag;
  const point = (e) => {
    const x = e.clientX - track.getBoundingClientRect().left;
    const j = Array.from(list.children).findIndex(
      (el) => x < el.offsetLeft + el.offsetWidth,
    );
    if (j < 0) return plan.total;
    const el = list.children[j],
      cut = plan.cuts[j];
    return (
      cut.offset +
      clamp(
        Math.round(((x - el.offsetLeft) * cut.frames) / el.offsetWidth),
        0,
        cut.frames - 1,
      )
    );
  };
  track.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    track.setPointerCapture(e.pointerId);
    const edge = e.target.dataset.edge;
    const cut = current();
    drag = { edge, cut, origin: point(e) };
    if (!edge) scrub(point(e));
    else pause();
  };
  track.onpointermove = (e) => {
    if (!drag) return;
    if (!drag.edge) return scrub(point(e));
    const { cut, edge, origin } = drag;
    const delta = point(e) - origin;
    const left = edge === "left";
    const first = left ? clamp(delta, 0, cut.frames - 1) : 0;
    const last = left ? cut.frames : clamp(cut.frames + delta, 1, cut.frames);
    drag.part = segmentOf(cut.clip, first, last);
    const el = list.children[selected];
    el.style.clipPath =
      "inset(0 " +
      100 * (1 - last / cut.frames) +
      "% 0 " +
      (100 * first) / cut.frames +
      "%)";
    seek(cut.offset + (left ? first : last - 1));
  };
  track.onpointercancel = () => {
    if (drag) {
      drag = null;
      render();
      seek(frame);
    }
  };
  track.onlostpointercapture = () => {
    if (!drag) return;
    const { cut, part, edge } = drag;
    drag = null;
    if (part && part.frames !== cut.frames)
      replace([part], cut.offset + (edge === "left" ? 0 : part.frames - 1));
    else if (edge) list.children[selected].style.clipPath = "";
  };
  window.addEventListener("keydown", (e) => {
    if (
      drag ||
      standalone ||
      $("modal").open ||
      /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)
    )
      return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") undo();
    else if (!plan || e.metaKey || e.ctrlKey || e.altKey) return;
    else if (e.key.toLowerCase() === "s") split();
    else if (e.key === "Backspace" || e.key === "Delete") remove();
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft")
      scrub(frame + (e.key === "ArrowRight" ? 1 : -1));
    else return;
    e.preventDefault();
  });
  async function add(files, settings) {
    if (loading || !files.length) return;
    loading = true;
    pause();
    const added = [],
      pending = [];
    $("addClips").disabled = $("exportBtn").disabled = true;
    try {
      for (const [j, file] of files.entries()) {
        if (!file.type.startsWith("video/"))
          throw Error("Select video files for the timeline.");
        const media = document.createElement("video");
        media.muted = media.playsInline = true;
        const source = { media };
        pending.push(source);
        await new Promise((ok, fail) => {
          media.onloadeddata = ok;
          media.onerror = () => fail(Error("Could not decode " + file.name));
          media.src = URL.createObjectURL(file);
        });
        const duration = media.duration;
        if (!Number.isFinite(duration) || duration <= 0)
          throw Error("Invalid video duration.");
        const opts = settings?.[j] || {};
        const start = opts.start ?? 0,
          seconds = opts.seconds ?? duration;
        if (start + seconds > duration + 1e-5)
          throw Error("Trim exceeds video duration for clip " + (j + 1));
        const i = opts.shot
          ? shots().findIndex(
              ([name]) => name.toLowerCase() === opts.shot.toLowerCase(),
            )
          : initialShot(clips.length + j);
        if (i < 0) throw Error("Unknown shot for clip " + (j + 1));
        const frames = Math.max(1, Math.round(seconds * fps));
        const c = document.createElement("canvas");
        c.width = 144;
        c.height = 96;
        c.getContext("2d").drawImage(media, 0, 0, c.width, c.height);
        source.poster = c.toDataURL("image/jpeg");
        added.push({
          name: file.name,
          source,
          media,
          start,
          seconds,
          i,
          frames,
          span: frames,
          from: 0,
        });
      }
    } catch (e) {
      pending.forEach((s) => release(s.media));
      alert(e.message);
      return;
    } finally {
      loading = false;
      $("addClips").disabled = $("exportBtn").disabled = false;
    }
    pending.forEach((s) => sources.add(s));
    apply([...clips, ...added], plan?.total || 0, !!plan);
    if (!settings)
      for (const source of pending) {
        await filmstrip(source);
        paint();
      }
  }
  input.onchange = () => {
    add([...input.files], input.clipSettings);
    input.value = "";
    delete input.clipSettings;
  };
  $("addClips").onclick = () => input.click();
  return {
    get plan() {
      return standalone ? null : plan;
    },
    get frame() {
      return frame;
    },
    current,
    seek,
    add,
    angle,
    render,
    clear() {
      history.length = 0;
      apply([], 0, false);
    },
  };
}
