import { scenes } from "./catalog.mjs";
import desk from "./desk.webp";

export function scenePicker(choose) {
  const list = document.getElementById("scenes");
  const buttons = new Map();
  for (const [id, scene] of Object.entries(scenes)) {
    const button = document.createElement("button");
    button.type = "button";
    button.value = id;
    const swatch = document.createElement("span");
    if (id === "desk") swatch.style.backgroundImage = "url(" + desk + ")";
    swatch.setAttribute("aria-hidden", "true");
    button.append(swatch, scene.title);
    button.onclick = () => choose(id);
    list.append(button);
    buttons.set(id, button);
  }
  return (active) => {
    for (const [id, button] of buttons)
      button.setAttribute("aria-pressed", String(active === id));
  };
}

// Screens stay in memory. A separate cover is optional and is kept when
// switching back and forth between devices during a working session.
export function coverPicker(change) {
  const input = document.getElementById("coverFile");
  const pick = document.getElementById("pickCover");
  const clear = document.getElementById("clearCover");
  const label = document.getElementById("coverName");
  const original = label.textContent;
  let picture = null;
  let request = 0;
  const select = (img, name) => {
    picture = img;
    label.textContent = name;
    pick.textContent = img ? "Replace cover image" : "Add cover image";
    clear.hidden = !img;
    change(img);
  };
  pick.onclick = () => input.click();
  clear.onclick = () => {
    request++;
    select(null, original);
  };
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    const id = ++request;
    input.value = "";
    const img = new Image();
    img.src = URL.createObjectURL(file);
    try {
      await img.decode();
      if (id === request) select(img, file.name);
    } catch {
      if (id === request) label.textContent = "Choose a PNG, JPEG or WebP cover.";
    } finally {
      URL.revokeObjectURL(img.src);
    }
  };
  return () => picture;
}
