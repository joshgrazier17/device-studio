const silver = ["Silver", "#d4d3d1"];
const choices = {
  phone: [
    ["Black", "#323235"],
    silver,
    ["Glacier", "#aecada"],
    ["Burgundy", "#733342"],
  ],
  ipad: [silver, ["Space Black", "#444447"]],
  duo: [silver, ["Graphite", "#424449"]],
  galaxy: [silver, ["Graphite", "#424449"], ["Ice blue", "#bacbd8"]],
};
export function finishes(device, layout, model, refresh) {
  const options = choices[device],
    group = document.getElementById("finishes");
  group.replaceChildren();
  function set(name) {
    const [label, color] = options.find(([label]) => label === name) ?? silver;
    layout.finish = label;
    document.getElementById("finishName").textContent = label;
    model.finish(color);
    for (const button of group.children)
      button.setAttribute("aria-pressed", button.title === label);
  }
  for (const [name, color] of options) {
    const b = document.createElement("button");
    b.className = "swatch";
    b.title = name;
    b.setAttribute("aria-label", name);
    b.style.background = color;
    b.onclick = () => {
      set(name);
      refresh();
    };
    group.append(b);
  }
  set(layout.finish);
}
