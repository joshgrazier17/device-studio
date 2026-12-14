export function hexColour(text) {
  const code = text.trim().replace(/^#/, "");
  if (!/^(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(code)) return null;
  return (
    "#" +
    (code.length === 3
      ? [...code].map((c) => c + c).join("")
      : code
    ).toLowerCase()
  );
}

export function bindHex(input, apply) {
  let current,
    dirty = false;
  const sync = (colour) => {
    dirty = false;
    current = colour;
    input.value = colour.toUpperCase();
    input.setCustomValidity("");
  };
  input.onfocus = () => input.select();
  input.oninput = () => {
    dirty = true;
    input.setCustomValidity("");
    const code = hexColour(input.value);
    if (code && input.value.trim().replace(/^#/, "").length === 6) apply(code);
  };
  input.onblur = () => {
    if (!dirty) return;
    const code = hexColour(input.value);
    if (code) apply(code);
    else sync(current);
  };
  input.onkeydown = (e) => {
    if (e.key === "Escape") {
      sync(current);
      input.blur();
    }
    if (e.key !== "Enter") return;
    if (!hexColour(input.value)) {
      input.setCustomValidity("Enter a hex colour such as #F0F0F0 or #ABC.");
      input.reportValidity();
    } else input.blur();
  };
  return sync;
}
