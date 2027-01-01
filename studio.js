import { clipEditor } from "./clips";
import { teasers, glimpses, teaserTarget, teaserShots } from "./teasers";
import { bindHex } from "./backdrop";
import {
  social,
  stills,
  lightingPhase,
  compositionAnchor,
  compositionFrame,
} from "./compositions.mjs";
import { display } from "./corners";
import { tablet } from "./ipad-dimensions.mjs";
import { loadHome } from "./face";
import { macro, macroTarget, interpolate } from "./macro";
import { Zip, ZipPassThrough } from "fflate";
import { loadMusic, music, listen, silence, encodeScore } from "./soundtrack";
import { launch, targetFor } from "./launch";
import { finishes } from "./finish";
import { randomMix } from "./mix.mjs";
import { closeups, demoCanvas } from "./phone";
import { banks } from "./banks";
import { studio, wallpaper } from "./model";
import { devices, layoutKey, scenes, sessionKey, supportedScene, tabletop } from "./scenes/catalog.mjs";
import { hinge } from "./scenes/motion.mjs";
import { handset } from "./scenes/handset";
import { loadDesk } from "./scenes/table";
import { scenePicker, coverPicker } from "./scenes/controls";
import {
  Output,
  Mp4OutputFormat,
  BufferTarget,
  CanvasSource,
} from "mediabunny";
banks.push(launch, macro, social, stills, ...teasers, tabletop);
let sceneId = "studio";
const onDesk = () => sceneId === "desk";
const lastDevice = { studio: "phone" };
const deskSetup = { ...scenes.desk.defaults };
let deskMaps;
const isTeaser = () => banks[active].teaser;
const composed = () => banks[active] === social || banks[active] === stills;
const bankButtons = [];
const isMacro = () => banks[active] === macro;
const $ = (id) => document.getElementById(id);
// An offline MCP request still uses the same controls and export path.
// It has no live viewer to populate with previews or autoplay.
const renderOnly = window.deviceStudioRenderOnly === true;
const view = $("view"),
  models = { ipad: studio(view) },
  wall = wallpaper(),
  seek = $("seek"),
  duration = $("duration");
let active = 0,
  presets = banks[0].shots,
  edits = structuredClone(presets);
let device = "ipad",
  model = models.ipad,
  mediaSource = null;
const phoneWall = demoCanvas(wall),
  wideWall = demoCanvas(wall, true);
const layouts = {
  ipad: { ratio: "16", orientation: 0, active: 0 },
  phone: { ratio: "9", orientation: 1, active: 4 },
};
const sessions = {};
const slot = (i) => sessionKey(sceneId, device, i);
const demo = () =>
  device === "phone" || device === "galaxy"
    ? $("orientation").selectedIndex === 1
      ? phoneWall
      : wideWall
    : wall;
function rememberLayout() {
  const key = layoutKey(sceneId, device);
  lastDevice[sceneId] = device;
  layouts[key] = {
    ...layouts[key],
    ratio: $("ratio").value,
    orientation: $("orientation").selectedIndex,
    active,
  };
}
const paintScenes = scenePicker((scene) => {
  if (scene !== sceneId)
    switchDevice(lastDevice[scene] ?? device, false, scene);
});
const cover = coverPicker((picture) => {
  if (device !== "duo") return;
  model.cover(picture);
  refreshCards();
});
function switchDevice(id, initial = false, requested = sceneId) {
  pause();
  if (!initial) {
    capture();
    rememberLayout();
    model.release();
  }
  sceneId = supportedScene(requested, id);
  const environment = scenes[sceneId];
  device = $("device").value = id;
  lastDevice[sceneId] = device;
  paintScenes(sceneId);
  const desk = onDesk();
  $("studioBanks").hidden = desk;
  $("deskBanks").hidden = $("deskControls").hidden = !desk;
  $("backdropControls").hidden = desk;
  $("groupTitle").textContent = desk ? "Camera" : "Compositions";
  $("coverControl").hidden = device !== "duo";
  $("pen").checked = deskSetup.pen;
  $("keyboard").checked = deskSetup.keyboard;
  foldAngle.set(deskSetup.angle);
  document.querySelector(".hint").textContent = desk
    ? "Drag to frame · Scroll to zoom · Camera locked overhead"
    : "Drag to rotate · Scroll to zoom";
  for (const { input } of sliders.slice(0, 3)) input.parentElement.hidden = desk;
  fov.input.min = desk ? 10 : 18;
  // The lifted cover is 82 mm above the hinge at the midpoint. Even at
  // maximum zoom the virtual lens must stay above that envelope.
  fov.input.max = id === "duo" ? 26 : 48;
  const phone = id === "phone";
  model = models[id] ??= scenes.studio.devices.includes(id)
    ? studio(view, phone, models.ipad.renderer)
    : handset(id, models.ipad.renderer);
  bankButtons[banks.indexOf(macro)].hidden = $("oledPanel").hidden = !phone || desk;
  const key = layoutKey(sceneId, id);
  const layout = layouts[key] ??= {
    ...environment.layout(id),
    active: banks.indexOf(environment.bank),
  };
  if (desk) layout.active = banks.indexOf(environment.bank);
  finishes(id, layout, model, refreshCards);
  $("ratio").value = layout.ratio;
  $("orientation").selectedIndex = layout.orientation;
  model.source(clips.current()?.clip.media || mediaSource || demo());
  model.cover?.(cover());
  changeBank(layout.active, true);
  if (!mediaSource && !clips.current())
    $("thumb").src = demo().toDataURL("image/jpeg", 0.7);
}
$("device").onchange = () => switchDevice($("device").value);
for (const id of ["pen", "keyboard"]) $(id).onchange = () => {
  deskSetup[id] = $(id).checked;
  refreshCards();
};

let index = 0,
  end = 0,
  t = 0,
  fit = 0,
  bg = "#ffffff",
  video,
  url,
  playing = false,
  start = 0,
  busy = false,
  cancelled = false;
const shot = () => edits[index],
  pose = () => shot()[end + 1],
  framesFor = (i) => Math.round((30 * +duration.value) / (edits[i][3] ?? 1)),
  seconds = () => framesFor(index) / 30;
const speed = $("speed"),
  sequence = $("sequence");
function lengthLabel(n) {
  return Number(n.toFixed(2)) + "s";
}
function timing() {
  $("timing").hidden = speed.parentElement.hidden =
    !!clips.plan || banks[active] === stills;
  drift.set(shot()[4] ?? 100);
  speed.value = shot()[3] ?? 1;
  fill(speed);
  $("rate").value = Number(speed.value) + "×";
  $("timing").textContent =
    lengthLabel(+duration.value) +
    " at 1× · " +
    lengthLabel(seconds()) +
    " for this shot";
}
function timeline(all, selected = index) {
  let total = 0;
  const cuts = (all ? edits.map((_, i) => i) : [selected]).map((i) => {
    const frames = framesFor(i);
    const cut = { i, frames, offset: total };
    total += frames;
    return cut;
  });
  return { cuts, total };
}
for (const i of [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30])
  duration.add(new Option(i + "s", i));
duration.value = "5";
function fill(input) {
  input.style.setProperty(
    "--p",
    (100 * (input.value - input.min)) / (input.max - input.min) + "%",
  );
}
function select(id, i) {
  Array.from($(id).children).forEach((el, j) => {
    el.classList.toggle("on", i === j);
    if (el.tagName === "BUTTON") el.setAttribute("aria-pressed", i === j);
  });
}
function segment(id, action) {
  Array.from($(id).children).forEach(
    (el, i) =>
      (el.onclick = () => {
        select(id, i);
        action(i);
      }),
  );
}
const appearanceKey = "frame.appearance";
const modes = Array.from($("appearance").children, (button) => button.value);
const rootStyle = document.documentElement.style;
select("appearance", modes.indexOf(rootStyle.colorScheme || "system"));
segment("appearance", (i) => {
  const scheme = modes[i] === "system" ? "" : modes[i];
  rootStyle.colorScheme = scheme;
  try {
    if (scheme) localStorage.setItem(appearanceKey, scheme);
    else localStorage.removeItem(appearanceKey);
  } catch {
    // Storage can be blocked for local files. The theme still works in this tab.
  }
});
window.addEventListener("storage", ({ key, newValue }) => {
  if (key !== appearanceKey && key !== null) return;
  rootStyle.colorScheme =
    newValue === "light" || newValue === "dark" ? newValue : "";
  select("appearance", modes.indexOf(rootStyle.colorScheme || "system"));
});
function slider(parent, title, min, max, unit, initial, change) {
  const row = document.createElement("label");
  row.className = "control";
  row.innerHTML =
    title +
    '<input type="range" min="' +
    min +
    '" max="' +
    max +
    '"><output></output>';
  $(parent).append(row);
  const input = row.firstElementChild;
  input.ariaLabel = title;
  function set(v) {
    input.value = v;
    fill(input);
    row.lastChild.value = input.value + unit;
  }
  input.oninput = () => {
    set(input.value);
    change(+input.value);
  };
  set(initial);
  return { input, set };
}
const sliders = [
  ["Yaw", -360, 360],
  ["Pitch", -65, 65],
  ["Roll", -90, 90],
  ["Zoom", 45, 420],
  ["X", -80, 80],
  ["Y", -80, 80],
].map(([name, min, max], i) =>
  slider("params", name, min, max, i < 3 ? "°" : "%", pose()[i], (v) => {
    pose()[i] = v;
    go(composed() ? t : end);
  }),
);
const foldAngle = slider("hinge", "Hinge", 0, 180, "°", deskSetup.angle, (value) => {
  deskSetup.angle = value;
  draw();
});
foldAngle.input.onchange = refreshCards;
const drift = slider("drift", "Drift", 0, 200, "%", 100, (v) => {
  shot()[4] = v;
  draw();
});
const glare = slider("lights", "Glare", 0, 55, "%", 9, draw),
  shadow = slider("lights", "Shadow", 0, 60, "%", 14, draw);
for (const color of [
  "#ffffff",
  "#e4e5ea",
  "#16171b",
  "#c8dcfa",
  "#dfd6ff",
  "#edd9c4",
]) {
  const b = document.createElement("button");
  b.className = "swatch";
  b.style.background = color;
  b.ariaLabel = color;
  b.onclick = () => applyBackdrop(color);
  $("colors").append(b);
}
const picker = document.createElement("input");
picker.type = "color";
picker.ariaLabel = "Custom background";
picker.oninput = () => applyBackdrop(picker.value);
$("colors").append(picker);
const syncHex = bindHex($("backdropHex"), applyBackdrop);
function syncBackdrop(color) {
  bg = picker.value = color;
  syncHex(color);
  select(
    "colors",
    Array.from($("colors").children).findIndex((b) => b.ariaLabel === bg),
  );
}
function applyBackdrop(color) {
  const changed = color !== bg || $("stage").value !== "0";
  $("stage").value = "0";
  syncBackdrop(color);
  if (changed) refreshCards();
}
const defaults = {
  pixels: 94,
  diffusion: 36,
  point: [0, 0],
  mode: 0,
  blur: 0,
  field: 15,
  amount: 0,
  radius: 38,
  threshold: 72,
  tone: 0,
};
let fx = structuredClone(defaults),
  aim = false,
  bypass = false,
  markerTimer;
const effects = {};
for (const [id, label, min, max, group] of [
  ["pixels", "Intensity", 0, 100, "oled"],
  ["diffusion", "Diffusion", 0, 100, "oled"],
  ["blur", "Blur", 0, 100, "dof"],
  ["field", "In focus", 0, 100, "dof"],
  ["amount", "Amount", 0, 100, "halation"],
  ["radius", "Radius", 4, 100, "halation"],
  ["threshold", "Threshold", 10, 95, "halation"],
]) {
  effects[id] = slider(group, label, min, max, "%", fx[id], (v) => {
    fx[id] = v;
    enableFX();
    draw();
  });
}
function enableFX() {
  bypass = false;
  $("bypass").textContent = "View original";
}
function aiming(on) {
  aim = on;
  view.classList.toggle("aim", !!on);
  $("targetPick").textContent =
    on === "zoom" ? "Cancel selection" : "Pick zoom target";
  $("targetHelp").textContent =
    on === "zoom"
      ? "Click the screen detail to magnify."
      : banks[active] === glimpses
        ? "All six shots · Adjust blur in Effects."
        : "All six shots · Adjust pixels in Effects.";

  on = on === true;
  $("pick").classList.toggle("active", on);
  $("pick").textContent = on ? "Cancel focus selection" : "◎  Pick focus point";
  $("tip").textContent = on
    ? "Click a point on the device to keep it sharp."
    : fx.mode
      ? "Keep a circular area sharp at any angle."
      : onDesk() ? "Pick a focus point or use Spot for a level shot."
      : "Tilt the device for a stronger depth effect.";
}
function restoreLens(saved) {
  fx = { ...structuredClone(defaults), ...saved };
  for (const [id, s] of Object.entries(effects)) s.set(fx[id]);
  select("tones", fx.tone);
  select("mode", fx.mode);
  aiming(false);
  enableFX();
}
segment("tabs", (i) => {
  ["editor", "lightingPanel", "lens"].forEach(
    (panel, n) => ($(panel).hidden = n !== i),
  );
  document.querySelector("aside").scrollTop = 0;
  aiming(false);
  draw();
});
segment("mode", (i) => {
  fx.mode = i;
  aiming(false);
  enableFX();
  draw();
});
segment("tones", (i) => {
  fx.tone = i;
  if (!fx.amount) effects.amount.set((fx.amount = 45));
  enableFX();
  draw();
});
$("centre").onclick = () => {
  fx.picked = false;
  fx.point = [0, 0];
  aiming(false);
  enableFX();
  draw();
};
$("pick").onclick = () => {
  pause();
  aiming(!aim);
};
$("resetLens").onclick = () => {
  restoreLens({});
  draw();
};
$("bypass").onclick = () => {
  bypass = !bypass;
  $("bypass").textContent = bypass ? "Show effects" : "View original";
  draw();
};
function focusAt(e) {
  const rect = view.getBoundingClientRect();
  const point = model.pick(
    (e.clientX - rect.left) / rect.width,
    (e.clientY - rect.top) / rect.height,
  );
  if (!point) {
    $(aim === "zoom" ? "targetHelp" : "tip").textContent =
      "Click inside the device. Try again.";
    return;
  }
  if (aim === "zoom") {
    const [w, h] = device === "phone" ? display : tablet.display;
    if (Math.abs(point[0]) > w / 2 || Math.abs(point[1]) > h / 2) {
      $("targetHelp").textContent = "Click inside the screen.";
      return;
    }
    fx.target = point.slice(0, 2);
    fx.picked = false;
    aiming(false);
    refreshCards();
    return;
  }
  fx.picked = true;
  fx.point = point;
  if (!fx.blur) effects.blur.set((fx.blur = 60));
  const mark = $("marker"),
    box = view.parentElement.getBoundingClientRect();
  mark.style.left = e.clientX - box.left + "px";
  mark.style.top = e.clientY - box.top + "px";
  mark.hidden = false;
  clearTimeout(markerTimer);
  markerTimer = setTimeout(() => (mark.hidden = true), 900);
  aiming(false);
  enableFX();
  draw();
}
aiming(false);

const lightMotion = slider("lights", "Sweep", 0, 100, "%", 0, draw),
  fov = slider("lights", "Lens", 18, 48, "°", 27, draw);
$("stage").onchange = refreshCards;
$("targetPick").onclick = () => {
  pause();
  aiming(aim === "zoom" ? false : "zoom");
  draw();
};
$("targetReset").onclick = () => {
  aiming(false);
  delete fx.target;
  fx.picked = false;
  refreshCards();
};
function sceneSettings(i, phase, zoom) {
  return {
    desk: onDesk() ? {
      ...deskSetup, device, maps: deskMaps, fov: +fov.input.value,
      fold: device === "duo" ? hinge(i, phase, deskSetup.angle) : null,
    } : null,
    stage: +$("stage").value,
    phase: lightingPhase(banks[active], edits[i], phase),
    trackFocus: isTeaser(),
    anchor: isTeaser()
      ? teaserTarget(
          banks[active],
          i,
          device === "phone",
          $("orientation").selectedIndex === 1,
          fx.target,
          !mediaSource && !video,
        )
      : composed()
        ? compositionAnchor(
            banks[active],
            i,
            $("orientation").selectedIndex === 1,
            device === "phone",
          )
        : isMacro()
          ? macroTarget(
              zoom,
              fx.target ??
                (mediaSource || video || !$("orientation").selectedIndex
                  ? [0, 0]
                  : [-0.904, 0.196]),
            )
          : active === 4
            ? targetFor(i, device === "phone")
            : null,
    lightMotion: +lightMotion.input.value,
    fov: +fov.input.value,
  };
}
function frame(p) {
  if (composed()) return compositionFrame(banks[active], shot(), index, p);
  const f =
    $("ease").value === "Cruise" ? 0.7 * p + 0.3 * p * p * (3 - 2 * p) : p;
  return interpolate(shot()[1], shot()[2], f, isMacro());
}
function draw(stillExport = false) {
  const picking = aim === "zoom";
  const params = picking ? [0, 0, 0, 100, 0, 0] : frame(t);
  if (!renderOnly || busy || stillExport === true)
    model.draw(
      params,
      $("orientation").selectedIndex === 1,
      fit,
      bg,
      +glare.input.value,
      +shadow.input.value,
      bypass || picking ? null : fx,
      +$("lighting").value,
      picking ? {} : sceneSettings(index, t, params[3]),
    );
  seek.value = t;
  fill(seek);
  $("time").textContent =
    (t * seconds()).toFixed(1) + " / " + lengthLabel(seconds());
}
function size(h, ratio = $("ratio").value) {
  const a = { 16: 16 / 9, 9: 9 / 16, 1: 1, 4: 4 / 3, 5: 4 / 5 }[ratio];
  return a < 1
    ? [h, Math.round(h / a / 2) * 2]
    : [Math.round((h * a) / 2) * 2, h];
}
function resize() {
  if (busy || renderOnly) return;
  const [w, h] = size(1080),
    box = view.parentElement;
  const s = Math.min(box.clientWidth / w, box.clientHeight / h);
  model.renderer.setSize(Math.round(w * s * 2), Math.round(h * s * 2), false);
  view.style.width = w * s + "px";
  view.style.height = h * s + "px";
  draw();
}
function sync() {
  $("bankTitle").textContent = banks[active].name;
  $("shotTitle").textContent = shot()[0];
  $("hinge").hidden = device !== "duo" || index !== 5;
  timing();
  sliders.forEach((s, i) => s.set(pose()[i]));
  select("ends", end);
  select("shots", index);
  const current = $("shots").children[index];
  if (playing && !clips.plan && current && window.innerWidth > 930)
    current.scrollIntoView({ block: "nearest" });
}
let animationFrame;
function playMedia() {
  video?.play().catch((error) => {
    if (error.name !== "AbortError") throw error;
  });
}
function pause() {
  cancelAnimationFrame(animationFrame);
  playing = false;
  video?.pause();
  $("play").innerHTML =
    '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 4l12 8-12 8z"/></svg>';
  $("play").ariaLabel = "Play";
}
function go(p) {
  pause();
  t = p;
  if (clips.plan) {
    const cut = clips.current();
    video.currentTime = sourceTime(cut, clips.frame);
  } else if (video) video.currentTime = (t * seconds()) % video.duration;
  draw();
}
function choose(i) {
  aiming(false);
  end = 0;
  if (clips.plan) return clips.angle(i);
  index = i;
  sync();
  go(0);
}
segment("ends", (i) => {
  end = i;
  sync();
  go(i);
});
segment("fit", (i) => {
  fit = i;
  draw();
});
$("reset").onclick = () => {
  edits[index] = structuredClone(presets[index]);
  choose(index);
  refreshCards();
};
$("ratio").onchange = () => {
  resize();
  refreshCards();
};
$("orientation").onchange = () => {
  if (!mediaSource && !clips.current()) {
    model.source(demo());
    $("thumb").src = demo().toDataURL("image/jpeg", 0.7);
  }
  refreshCards();
};
$("lighting").onchange = refreshCards;
$("ease").onchange = draw;
function retime() {
  timing();
  if (clips.plan) return;
  if (playing) start = performance.now() - t * seconds() * 1000;
  else go(t);
  draw();
}
speed.oninput = () => {
  shot()[3] = +speed.value;
  retime();
};
duration.onchange = retime;
sequence.onchange = () => {
  if (sequence.checked) {
    choose(0);
    $("play").click();
  }
};
seek.oninput = () => go(+seek.value);
function tick(now) {
  if (!playing) return;
  if (clips.plan) {
    const f = Math.floor(((now - start) * 30) / 1000);
    if (f >= clips.plan.total) {
      pause();
      clips.seek(clips.plan.total - 1);
      return;
    }
    clips.seek(f, true);
    animationFrame = requestAnimationFrame(tick);
    return;
  }
  if (now - start >= seconds() * 1000) {
    const cycle = (timeline(sequence.checked).total * 1000) / 30;
    const elapsed = now - start;
    start += Math.floor(elapsed / cycle) * cycle;
    if (sequence.checked) {
      while (now - start >= seconds() * 1000) {
        start += seconds() * 1000;
        index = (index + 1) % edits.length;
        end = 0;
      }
      sync();
    } else if (video)
      video.currentTime = ((now - start) / 1000) % video.duration;
  }
  t = Math.max(0, (now - start) / (seconds() * 1000));
  draw();
  animationFrame = requestAnimationFrame(tick);
}
$("play").onclick = () => {
  aiming(false);
  if (playing) return pause();
  if (clips.plan) {
    if (clips.frame >= clips.plan.total - 1) clips.seek(0);
  } else if (t >= 1) go(0);
  playing = true;
  start =
    performance.now() - (clips.plan ? clips.frame / 30 : t * seconds()) * 1000;
  playMedia();
  $("play").innerHTML =
    '<svg viewBox="0 0 24 24"><path stroke-width="4" d="M8 5v14M16 5v14"/></svg>';
  $("play").ariaLabel = "Pause";
  animationFrame = requestAnimationFrame(tick);
};
$("expand").onclick = () => {
  const expanded = document.body.classList.toggle("expanded");
  $("expand").setAttribute("aria-pressed", expanded);
  $("expand").ariaLabel = $("expand").title = expanded
    ? "Exit expanded preview"
    : "Expand preview";
  resize();
};
window.onkeydown = (e) => {
  if (
    e.key === "Escape" &&
    !$("modal").open &&
    document.body.classList.contains("expanded")
  )
    $("expand").click();
  if (
    e.code === "Space" &&
    !$("modal").open &&
    (!["INPUT", "BUTTON", "SELECT"].includes(e.target.tagName) ||
      (clips.plan && e.target.closest("#timeline")))
  ) {
    e.preventDefault();
    $("play").click();
  }
};
let drag;
view.onpointerdown = (e) => {
  if (aim) {
    pause();
    focusAt(e);
    return;
  }
  view.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY, ...pose()];
  go(composed() ? t : end);
};
view.onlostpointercapture = () => (drag = null);
function set(i, v) {
  const s = sliders[i];
  s.set(Math.round(v));
  pose()[i] = +s.input.value;
}
view.onpointermove = (e) => {
  if (!drag) return;
  if (onDesk()) {
    set(4, drag[6] + (e.clientX - drag[0]) * 100 / view.clientWidth);
    set(5, drag[7] - (e.clientY - drag[1]) * 100 / view.clientHeight);
    draw();
    return;
  }
  set(0, drag[2] + (e.clientX - drag[0]) * 0.24);
  set(1, drag[3] + (e.clientY - drag[1]) * 0.24);
  draw();
};
view.onwheel = (e) => {
  e.preventDefault();
  set(
    3,
    isMacro()
      ? pose()[3] * Math.exp(-e.deltaY * 0.002)
      : pose()[3] - e.deltaY * 0.12,
  );
  go(composed() ? t : end);
};
function mediaReady(event) {
  if (event.target === video && !busy && !playing) {
    model.update();
    draw();
    if (modal.open) copyMonitor();
  }
}
let baseName = "Add image or video",
  baseThumb;
function use(media, src, name) {
  clips.clear();
  pause();
  aiming(false);
  if (url) URL.revokeObjectURL(url);
  video = media.videoWidth ? media : null;
  url = src;
  if (video) video.onseeked = mediaReady;
  mediaSource = src ? media : null;
  model.source(media);
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 120;
  c.getContext("2d").drawImage(media, 0, 0, 160, 120);
  $("thumb").src = baseThumb = c.toDataURL();
  $("filename").textContent = baseName = name || "Add image or video";
  $("clear").hidden = !src;
  if ($("shots").children.length) refreshCards();
  if (src && active === 4 && index < 3) choose(5);
  else go(0);
}
function loadFiles(files) {
  if (busy || modal.open) return;
  if (files.length > 1 || files[0]?.type.startsWith("video/"))
    clips.add([...files]);
  else load(files[0]);
}
async function load(file) {
  if (!file || busy || modal.open) return;
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    use(img, src, file.name);
  } catch {
    URL.revokeObjectURL(src);
    alert("Could not read this file. Try PNG, JPG or H.264 MP4.");
  }
}
$("drop").onclick = () => $("file").click();
$("file").onchange = (e) => {
  loadFiles(e.target.files);
  e.target.value = "";
};
$("clear").onclick = () => use(demo());
window.addEventListener("paste", (e) => {
  const f = e.clipboardData?.files[0];
  if (f && !modal.open) loadFiles([f]);
});
window.ondragover = (e) => {
  e.preventDefault();
  document.body.classList.add("over");
};
window.ondragleave = () => document.body.classList.remove("over");
window.ondrop = (e) => {
  e.preventDefault();
  window.ondragleave();
  loadFiles(e.dataTransfer.files);
};
function save(blob, ext) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download =
    (device === "phone" ? "iPhone-18-Pro-" : device === "ipad" ? "iPad-" : devices[device].title + "-") +
    (onDesk() ? "Dawn-Desk-" : "") +
    banks[active].name +
    (ext !== "png" && scope.value !== "one"
      ? scope.value === "clips"
        ? "-Timeline"
        : scope.value === "mix"
          ? "-Mix-" + mixPlan.total / 30 + "s"
          : ""
      : "-" + shot()[0]) +
    "." +
    ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
$("save").onclick = async () => {
  aiming(false);
  pause();
  if (video?.seeking) {
    const source = video;
    await new Promise((resolve) =>
      source.addEventListener("seeked", resolve, { once: true }),
    );
    if (source !== video || busy) return;
    model.update();
  }
  model.renderer.setSize(...size(2160), false);
  draw(true);
  view.toBlob((blob) => save(blob, "png"));
  resize();
};
const modal = $("modal"),
  progress = $("progress"),
  quality = $("quality");
const scope = $("scope");
let mixPlan;
let previewRAF,
  original,
  position = 0;
const clips = clipEditor({
  shots: () => edits,
  initialShot: (j) =>
    !j ? index : banks[active] === launch ? 5 - (j % 3) : j % edits.length,
  pause,
  changed: (enabled) => {
    sequence.checked = false;
    sequence.disabled = enabled;
    scope.querySelector('[value="clips"]').disabled = !enabled;
    scope.value = enabled ? "clips" : "one";
    if (!enabled) {
      switchSource();
      const source = clips.current()?.clip;
      $("filename").textContent = source?.name || baseName;
      $("thumb").src = source?.source.poster || baseThumb || demo().toDataURL();
      $("clear").hidden = !source && !mediaSource;
      sync();
      go(0);
    }
  },
  preview: (cut, frame, running, switched) => {
    const changed = switchSource(cut.clip);
    const at = sourceTime(cut, frame);
    if (
      changed ||
      !running ||
      (switched && Math.abs(video.currentTime - at) > 1 / 30)
    ) {
      video.currentTime = at;
      if (running) playMedia();
    }
    if (changed || switched || index !== cut.i || !running) {
      index = cut.i;
      $("filename").textContent = cut.clip.name;
      $("thumb").src = cut.clip.source.poster;
      $("clear").hidden = false;
      sync();
    }
    showFrame(clips.plan, frame, cut);
  },
});
function switchSource(clip) {
  const source =
    clip?.media ?? clips.current()?.clip.media ?? mediaSource ?? demo();
  const next = source.videoWidth ? source : null;
  if (video === next) return false;
  video?.pause();
  video = next;
  if (video) video.onseeked = mediaReady;
  model.source(source);
  return true;
}
function sourceTime(cut, frame) {
  return cut.clip
    ? Math.min(
        Math.max(0, cut.clip.start + cut.clip.seconds - 0.0001),
        cut.clip.start + (frame - cut.offset) / 30,
      )
    : (frame / 30) % video.duration;
}
const planNow = () =>
  scope.value === "clips"
    ? clips.plan
    : scope.value === "mix"
      ? mixPlan
      : timeline(scope.value === "all", original?.index ?? index);
const mixAudio = (plan) =>
  music(plan, $("sound").value, +$("volume").value / 100);
function stopEdit() {
  cancelAnimationFrame(previewRAF);
  previewRAF = 0;
  silence();
  video?.pause();
  $("watch").textContent = "▶";
}
function showFrame(
  plan,
  frame,
  cut = plan.cuts.find((c) => frame < c.offset + c.frames) ?? plan.cuts.at(-1),
) {
  index = cut.i;
  t = Math.min(
    1,
    ((cut.from ?? 0) + frame - cut.offset) / (cut.span ?? cut.frames),
  );
  draw();
}
function copyMonitor() {
  const c = $("monitor");
  if (c.width !== view.width || c.height !== view.height) {
    c.width = view.width;
    c.height = view.height;
  }
  c.getContext("2d").drawImage(view, 0, 0);
}
function previewAt(p, seekVideo = true) {
  const plan = planNow();
  if (!plan || busy) return;
  position = p;
  const frame = Math.min(plan.total - 0.0001, p * plan.total);
  const j = plan.cuts.findIndex((c) => frame < c.offset + c.frames);
  const changed = switchSource(plan.cuts[j].clip);
  const crossed = $("strip").dataset.current !== String(j);
  if (video && (seekVideo || changed || crossed)) {
    video.currentTime = sourceTime(plan.cuts[j], frame);
    if (!seekVideo) playMedia();
  }
  showFrame(plan, frame, plan.cuts[j]);
  copyMonitor();
  $("scrub").value = p;
  fill($("scrub"));
  $("clock").textContent = (frame / 30).toFixed(1) + "s";
  $("cutLabel").textContent =
    j + 1 + " / " + plan.cuts.length + "  ·  " + shot()[0];
  if ($("strip").dataset.current !== String(j)) {
    $("strip").dataset.current = String(j);
    select("strip", j);
    select("order", j);
  }
}
function editStrip() {
  stopEdit();
  const plan = planNow();
  $("strip").replaceChildren();
  $("strip").dataset.current = "";
  $("watch").disabled = $("scrub").disabled = !plan;
  if (!plan) {
    $("cutLabel").textContent = "";
    $("clock").textContent = "0s";
    $("scrub").value = 0;
    fill($("scrub"));
    draw();
    copyMonitor();
    return;
  }
  for (const [i, cut] of plan.cuts.entries()) {
    const btn = document.createElement("button");
    btn.title = edits[cut.i][0];
    btn.textContent = plan.cuts.length <= 14 ? i + 1 : "";
    btn.style.flex = cut.frames + " 1 0";
    btn.onclick = () => {
      stopEdit();
      previewAt((cut.offset + 0.001) / plan.total);
    };
    $("strip").append(btn);
  }
  previewAt(0);
}
$("watch").onclick = () => {
  if (previewRAF) return stopEdit();
  if (position >= 0.999) previewAt(0);
  const plan = planNow();
  const buffer = mixAudio(plan);
  const length = plan.total / 30;
  const since = performance.now() - position * length * 1000;
  listen(buffer, position * length);
  playMedia();
  $("watch").textContent = "Ⅱ";
  function step(now) {
    const p = Math.min(1, Math.max(0, (now - since) / (length * 1000)));
    previewAt(p, false);
    if (p >= 1) stopEdit();
    else previewRAF = requestAnimationFrame(step);
  }
  previewRAF = requestAnimationFrame(step);
};
$("scrub").oninput = () => {
  stopEdit();
  previewAt(+$("scrub").value);
};
modal.onclose = () => {
  stopEdit();
  switchSource();
  if (original) {
    index = original.index;
    if (clips.plan) clips.seek(clips.frame);
    else go(original.t);
    original = null;
  }
};
$("sound").onchange = () => {
  stopEdit();
  const file = $("sound").value === "file";
  $("songName").hidden = !file;
  $("level").hidden = $("sound").value === "off";
  if (file && !$("song").files.length) $("song").click();
};
$("songName").onclick = () => $("song").click();
$("song").oncancel = () => {
  if (!$("song").files.length) {
    $("sound").value = "off";
    $("sound").onchange();
  }
};
$("song").onchange = async () => {
  stopEdit();
  const file = $("song").files[0];
  $("watch").disabled = $("render").disabled = true;
  try {
    await loadMusic(file);
    $("songName").textContent = file.name;
  } catch {
    $("song").value = "";
    $("sound").value = "off";
    $("sound").onchange();
    alert("Cannot decode that file. Try MP3 or WAV.");
  } finally {
    $("watch").disabled = false;
    details();
  }
};
$("volume").oninput = () => {
  stopEdit();
  fill($("volume"));
  $("vol").value = $("volume").value + "%";
};
fill($("volume"));
$("fps").onchange = details;
function rows() {
  $("order").replaceChildren();
  if (!mixPlan) return;
  let offset = 0;
  for (const [j, cut] of mixPlan.cuts.entries()) {
    cut.offset = offset;
    offset += cut.frames;
    const row = document.createElement("div"),
      sel = document.createElement("select");
    sel.ariaLabel = "Shot " + (j + 1);
    edits.forEach(([name], i) => sel.add(new Option(name, i)));
    sel.value = cut.i;
    sel.onchange = () => {
      cut.i = +sel.value;
      cut.span = Math.max(cut.frames, framesFor(cut.i));
      cut.from = Math.floor((cut.span - cut.frames) / 2);
      editStrip();
      previewAt((cut.offset + 0.01) / mixPlan.total);
    };
    const time = document.createElement("span");
    time.textContent = lengthLabel(cut.frames / 30);
    row.append(sel, time);
    for (const d of [-1, 1]) {
      const b = document.createElement("button");
      b.textContent = d < 0 ? "↑" : "↓";
      b.ariaLabel = d < 0 ? "Move earlier" : "Move later";
      b.disabled = !mixPlan.cuts[j + d];
      b.onclick = () => {
        mixPlan.cuts.splice(j, 1);
        mixPlan.cuts.splice(j + d, 0, cut);
        rows();
        editStrip();
        previewAt((cut.offset + 0.01) / mixPlan.total);
      };
      row.append(b);
    }
    $("order").append(row);
  }
}

function details() {
  const plan = planNow();
  $("render").disabled = !plan;
  $("render").textContent = $("batch").checked
    ? "Save ZIP · 4 videos"
    : "Save MP4";
  $("details").textContent = plan
    ? ($("batch").checked
        ? "4 ratios · " + quality.value + "p"
        : size(+quality.value).join(" × ")) +
      " · " +
      $("fps").value +
      " fps · " +
      lengthLabel(plan.total / 30)
    : scope.value === "clips"
      ? "Add videos to start a timeline."
      : "Enter a whole number from 1 to 120 seconds.";
}
function shuffle() {
  stopEdit();
  switchSource();

  const enabled = scope.value === "mix";
  $("mix").hidden = !enabled;
  if (enabled) {
    const seconds = $("mixLength");
    const previous = mixPlan?.cuts[0].i;
    mixPlan = seconds.validity.valid
      ? randomMix(
          +seconds.value * 30,
          +$("pace").value * 30,
          edits.map((_, i) => framesFor(i)),
          previous,
        )
      : null;
    $("order").replaceChildren();
    $("count").textContent = mixPlan
      ? banks[active].name + " · " + mixPlan.cuts.length + " shots"
      : "";
    $("shuffle").disabled = !mixPlan;
    rows();
    $("order").scrollTop = 0;
  }
  details();
  editStrip();
}
scope.onchange =
  $("mixLength").oninput =
  $("pace").onchange =
  $("shuffle").onclick =
    shuffle;
$("batch").onchange = quality.onchange = details;
$("exportBtn").onclick = () => {
  aiming(false);
  pause();
  original = { index, t };
  if (clips.plan) scope.value = "clips";
  if (sequence.checked && scope.value === "one") scope.value = "all";
  shuffle();
  modal.showModal();
};
$("closeBtn").onclick = () => {
  if (busy) cancelled = true;
  else modal.close();
};
modal.oncancel = (e) => {
  if (busy) {
    e.preventDefault();
    cancelled = true;
  }
};
$("render").onclick = async () => {
  stopEdit();
  const prev = original.t,
    prevIndex = original.index,
    plan = planNow();
  busy = true;
  document.querySelector(".export-grid").inert = true;
  cancelled = false;
  progress.value = 0;
  progress.hidden = false;
  $("mixLength").disabled =
    $("pace").disabled =
    $("shuffle").disabled =
    scope.disabled =
    quality.disabled =
    $("render").disabled =
      true;
  try {
    const pack = $("batch").checked;
    const formats = pack ? ["9", "16", "5", "1"] : [$("ratio").value];
    const parts = [];
    const archive = pack
      ? new Zip((error, bytes) => {
          if (error) throw error;
          parts.push(new Blob([bytes]));
        })
      : null;
    const fps = +$("fps").value;
    const { cuts } = plan,
      frames = Math.round((plan.total * fps) / 30);
    const audioWriter = await encodeScore(mixAudio(plan), frames / fps);
    for (const [number, ratio] of formats.entries()) {
      const [w, h] = size(+quality.value, ratio);
      model.renderer.setSize(w, h, false);
      const out = new Output({
        format: new Mp4OutputFormat(),
        target: new BufferTarget(),
      });
      const shutter = +$("shutter").value;
      const output = shutter ? document.createElement("canvas") : view;
      if (shutter) {
        output.width = w;
        output.height = h;
      }
      const ctx = shutter ? output.getContext("2d", { alpha: false }) : null;
      const track = new CanvasSource(output, {
        codec: "avc",
        bitrate:
          (+quality.value === 2160 ? 42000000 : 12000000) *
          (fps === 60 ? 1.5 : 1),
      });
      out.addVideoTrack(track, { frameRate: fps });
      const addAudio = audioWriter?.(out);
      await out.start();
      let cursor = 0;
      for (let i = 0; i < frames; i++) {
        if (cancelled) {
          await out.cancel();
          return;
        }
        const f = (i * 30) / fps;
        if (addAudio && i % fps === 0) await addAudio(i / fps);
        while (f >= cuts[cursor].offset + cuts[cursor].frames) cursor++;
        const cut = cuts[cursor];

        switchSource(cut.clip);
        if (video) {
          const at = sourceTime(cut, f);
          if (video.seeking || Math.abs(video.currentTime - at) > 0.0001)
            await new Promise((resolve, reject) => {
              const timeout = setTimeout(() => {
                video.removeEventListener("seeked", done);
                reject(Error("Timed out while reading screen footage."));
              }, 12000);
              function done() {
                clearTimeout(timeout);
                resolve();
              }
              video.addEventListener("seeked", done, { once: true });
              video.currentTime = at;
            });
          model.update();
        }
        if (ctx) {
          const samples = 6;
          for (let sample = 0; sample < samples; sample++) {
            const instant =
              f + (((sample + 0.5) / samples - 0.5) * shutter * 30) / fps;
            showFrame(
              plan,
              Math.max(cut.offset, Math.min(cut.offset + cut.frames, instant)),
              cut,
            );
            ctx.globalAlpha = 1 / (sample + 1);
            ctx.drawImage(view, 0, 0);
          }
        } else showFrame(plan, f, cut);
        await track.add(i / fps, 1 / fps);
        progress.value = (number + (i + 1) / frames) / formats.length;
        if (i % 10 === 0) {
          $("render").textContent =
            "Rendering " +
            w +
            " × " +
            h +
            " · " +
            Math.round(progress.value * 100) +
            "%";
          copyMonitor();
        }
        if (i % 5 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      await out.finalize();
      if (pack) {
        const entry = new ZipPassThrough(
          banks[active].name + "-" + w + "x" + h + ".mp4",
        );
        archive.add(entry);
        entry.push(new Uint8Array(out.target.buffer), true);
      } else save(new Blob([out.target.buffer], { type: "video/mp4" }), "mp4");
    }
    if (pack) {
      archive.end();
      save(new Blob(parts, { type: "application/zip" }), "zip");
    }
  } catch (e) {
    console.error(e);
    alert(
      "Export failed. Open in Chrome with hardware acceleration, or try 720p. " +
        e.message,
    );
  } finally {
    index = prevIndex;
    busy = false;
    document.querySelector(".export-grid").inert = false;
    $("mixLength").disabled =
      $("pace").disabled =
      $("shuffle").disabled =
      scope.disabled =
      quality.disabled =
      $("render").disabled =
        false;
    progress.hidden = true;
    original = null;
    switchSource();
    modal.close();
    resize();
    if (clips.plan) clips.seek(clips.frame);
    else go(prev);
  }
};
function capture() {
  sessions[slot(active)] = {
    edits,
    fx,
    index,
    light: glare.input.value,
    shade: shadow.input.value,
    bg,
    lighting: +$("lighting").value,
    stage: +$("stage").value,
    sweep: +lightMotion.input.value,
    fov: +fov.input.value,
  };
}
function refreshCards() {
  const [w, h] = composed() || isTeaser() || onDesk() ? size(180) : [320, 180];
  if (!renderOnly) model.renderer.setSize(w, h, false);
  $("shots").replaceChildren();
  edits.forEach(([name, first, last], i) => {
    const btn = document.createElement("button");
    btn.textContent = name;
    if (!renderOnly) {
      const progress = device === "duo" && i < 3 ? [0.51, 0.29, 0.83][i] : 0.22;
      const params = composed()
        ? compositionFrame(banks[active], edits[i], i, progress)
        : interpolate(first, last, progress, isMacro());
      model.draw(
        params,
        $("orientation").selectedIndex === 1,
        fit,
        bg,
        +glare.input.value,
        +shadow.input.value,
        fx,
        +$("lighting").value,
        sceneSettings(i, progress, params[3]),
      );
      const img = new Image();
      img.alt = "";
      img.src = view.toDataURL();
      img.style.background = bg;
      btn.prepend(img);
    }
    btn.dataset.number = String(i + 1).padStart(2, "0");
    btn.title = name + " · " + lengthLabel(framesFor(i) / 30);
    btn.onclick = () => {
      choose(i);
      if (!renderOnly && (banks[active] !== stills || video || sequence.checked))
        $("play").click();
    };
    $("shots").append(btn);
  });
  select("shots", index);
  resize();
}
function changeBank(i, reset = false) {
  if (!reset) capture();
  active = i;
  const bank = banks[i];
  presets = onDesk() ? scenes[sceneId].shots(device) :
    isTeaser() ? teaserShots(bank, device === "phone") : bank.shots;
  $("targetTools").hidden = !isMacro() && bank !== glimpses;
  sliders[3].input.max = isMacro() ? 8000 : isTeaser() ? 3000 : 420;
  $("ends").hidden = $("ease").parentElement.hidden = composed();
  $("drift").hidden = bank !== social;
  lightMotion.input.parentElement.hidden = bank === stills;
  $("timing").hidden = speed.parentElement.hidden = bank === stills;
  $("cameraTitle").textContent = composed() ? "Framing" : "Camera motion";
  $("shotsTitle").textContent = isTeaser()
    ? "Teaser shots"
    : bank === social
      ? "Subtle loops"
      : bank === stills
        ? "Static shots"
        : "Shots";
  $("shots").classList.toggle("composed", composed() || onDesk());
  $("compositionHint").hidden = !composed();
  $("compositionHint").textContent =
    bank === stills
      ? "Fixed camera · Screen videos still play."
      : "One gentle loop per shot.";
  if (
    device === "phone" &&
    !onDesk() &&
    i !== 4 &&
    !isMacro() &&
    !composed() &&
    !isTeaser()
  ) {
    presets =
      i === 0
        ? closeups
        : bank.shots.map(([name, ...poses]) => [
            name,
            ...poses.map(([yaw, pitch, roll, z, x, y]) => [
              yaw,
              pitch,
              Math.round(roll * 0.65),
              Math.round(z * (z < 110 ? 1.05 : 1)),
              Math.round(x * 0.74),
              y,
            ]),
          ]);
  }
  const state = sessions[slot(i)] || {
    ...bank,
    index: device === "phone" && bank === launch ? 5 : 0,
    edits: structuredClone(presets),
  };
  edits = state.edits;
  if (edits[5][0] === "Still") {
    if (
      JSON.stringify(edits[5][1]) === JSON.stringify(edits[5][2]) &&
      JSON.stringify(edits[5][1]) === JSON.stringify(presets[5][1])
    )
      edits[5] = structuredClone(presets[5]);
    else edits[5][0] = "Slide";
  }
  syncBackdrop(state.bg);
  glare.set(state.light);
  shadow.set(state.shade);
  $("lighting").value = state.lighting;
  $("stage").value = state.stage ?? 0;
  lightMotion.set(state.sweep ?? (i === 4 ? 65 : 0));
  fov.set(state.fov ?? (i === 4 ? 22 : 27));
  restoreLens(
    isTeaser() && device === "ipad" ? { mode: 1, ...state.fx } : state.fx,
  );
  bankButtons.forEach((button, n) => {
    button.classList.toggle("on", n === i);
    button.setAttribute("aria-pressed", n === i);
  });
  if (clips.plan) {
    pause();
    clips.render();
    clips.seek(clips.frame);
  } else choose(state.index);
  refreshCards();
  document.querySelector(".library").scrollTop = 0;
}
banks.forEach(({ name, bg, description }, i) => {
  const b = document.createElement("button");
  b.innerHTML = '<i style="background:' + bg + '"></i>' + name;
  b.title = description;
  b.onclick = () => {
    changeBank(i);
    if (!renderOnly && (banks[active] !== stills || video || sequence.checked))
      $("play").click();
  };
  bankButtons.push(b);
  if (banks[i] === tabletop) {
    $("deskBanks").append(b);
  } else if (banks[i] === social || banks[i] === stills) {
    b.innerHTML =
      (banks[i] === social
        ? '<svg viewBox="0 0 24 24"><path d="M3 12q4-13 9 0t9 0"/></svg>'
        : '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 16 5-5 5 5 3-3 4 4"/></svg>') +
      name;
    $("compositions").append(b);
  } else $(banks[i].teaser ? "teaserBanks" : "motionBanks").append(b);
});
$("resetBank").onclick = () => {
  delete sessions[slot(active)];
  changeBank(active, true);
};

const options = ["duration", "ease", "orientation", "ratio", "quality"];
const key = "frame.ipad.v1";
$("remember").title =
  "Remember camera and studio settings in this browser. Media stays separate.";
$("remember").onclick = () => {
  try {
    capture();
    rememberLayout();
    localStorage.setItem(
      key,
      JSON.stringify({
        sessions,
        layouts,
        sceneId,
        lastDevice,
        deskSetup,
        device,
        active,
        fit,
        values: options.map((id) => $(id).value),
      }),
    );
    $("remember").textContent = "Settings saved";
    setTimeout(() => ($("remember").textContent = "Save setup"), 2000);
  } catch {
    alert(
      "Browser storage is unavailable. Enable local storage to save your settings.",
    );
  }
};
let firstDevice = "phone";
let firstScene = "studio";
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved) {
    firstDevice = saved.device || "ipad";
    if (Object.hasOwn(scenes, saved.sceneId)) firstScene = saved.sceneId;
    if (saved.lastDevice) Object.assign(lastDevice, saved.lastDevice);
    if (saved.deskSetup) Object.assign(deskSetup, saved.deskSetup);
    options.forEach((id, i) => ($(id).value = saved.values[i]));
    if (saved.layouts) Object.assign(layouts, saved.layouts);
    else
      layouts.ipad = {
        orientation: saved.values[2].startsWith("Portrait") ? 1 : 0,
        ratio: saved.values[3],
        active: saved.active ?? 3,
      };
    if (!$("ease").value) $("ease").value = "Linear";
    fit = saved.fit;
    select("fit", fit);
    if (saved.sessions) {
      Object.assign(sessions, saved.sessions);
    } else {
      sessions[3] = { ...saved, lighting: 0 };
    }
  }
} catch (e) {
  console.warn(e);
}
Promise.all([loadHome(phoneWall), loadDesk()]).then(([, maps]) => {
  deskMaps = maps;
  switchDevice(firstDevice, true, firstScene);
  if (!renderOnly) new ResizeObserver(resize).observe(view.parentElement);
});
