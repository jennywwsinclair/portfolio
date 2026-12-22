// Screen size preview: a private tool for checking the site at different sizes.
// It only appears when index.html is opened from this computer, never on the published site.
(() => {
  const onThisComputer = location.protocol === "file:" || ["localhost", "127.0.0.1"].includes(location.hostname);
  if (!onThisComputer) return;

  const addStyles = (css) => {
    const style = document.createElement("style");
    style.textContent = css;
    document.head.append(style);
  };

  // Inside the preview itself: no second menu, and no scrollbar, as on a real phone
  if (window.name === "size-preview") {
    addStyles("html { scrollbar-width: none; } html::-webkit-scrollbar { display: none; }");
    return;
  }
  if (window.self !== window.top) return;

  // To add a size, copy a line: [name, width, height, ratio]
  const sizes = {
    Phones: [
      ["Smallest phone", 320, 568, "9:16"],
      ["Small phone", 375, 667, "9:16"],
      ["iPhone", 390, 844, "9:19.5"],
      ["Large Android", 412, 915, "9:20"],
      ["Large iPhone", 440, 956, "9:19.5"],
    ],
    Tablets: [
      ["Small tablet", 768, 1024, "3:4"],
      ["iPad Air", 820, 1180, "about 2:3"],
      ["Large tablet", 1024, 1366, "3:4"],
    ],
    Computers: [
      ["Small laptop", 1280, 800, "16:10"],
      ["Laptop", 1440, 900, "16:10"],
      ["Desktop", 1920, 1080, "16:9"],
      ["Ultrawide", 2560, 1080, "21:9"],
    ],
  };

  addStyles(`
    .size-tool { background: #4a4a4a; color: #fff; font: 400 0.875rem/1.3 var(--body); }
    .size-tool { position: sticky; top: 0; z-index: 20; } /* stays on screen while scrolling */
    .size-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 6px 16px; }
    .size-bar label { font-weight: 600; }
    .size-bar select, .size-bar button { min-height: 44px; max-width: 100%; padding: 0 12px; border: 1px solid #fff; border-radius: 10px; background: #fff; color: #0b0b0c; font: inherit; cursor: pointer; }
    .size-bar :focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
    .size-bar [hidden], .size-stage[hidden] { display: none; }
    .size-tool.previewing { position: fixed; inset: 0; z-index: 1000; display: flex; flex-direction: column; }
    .size-stage { flex: 1; min-height: 0; display: grid; place-items: center; overflow: hidden; background: #d5dddc; }
    .size-frame { overflow: hidden; border-radius: 8px; box-shadow: 0 0 0 1px #55605f, 0 8px 32px rgb(0 0 0 / 0.25); }
    .size-frame iframe { display: block; border: 0; background: #fff; transform-origin: 0 0; }
    html.size-previewing { overflow: hidden; }
  `);

  const tool = document.createElement("div");
  tool.className = "size-tool";
  tool.setAttribute("role", "region");
  tool.setAttribute("aria-label", "Screen size preview");
  tool.innerHTML = `
    <div class="size-bar">
      <label for="size-select">Screen size</label>
      <select id="size-select"><option value="">My window (no preview)</option></select>
      <button type="button" hidden>Rotate</button>
      <span class="size-note" role="status"></span>
    </div>
    <div class="size-stage" hidden><div class="size-frame"></div></div>`;
  const select = tool.querySelector("select");
  const rotate = tool.querySelector("button");
  const note = tool.querySelector(".size-note");
  const stage = tool.querySelector(".size-stage");
  const holder = tool.querySelector(".size-frame");

  for (const [group, list] of Object.entries(sizes)) {
    const options = document.createElement("optgroup");
    options.label = group;
    for (const [name, width, height, ratio] of list) {
      options.append(new Option(`${name}: ${width} × ${height} (${ratio})`, `${width}x${height}`));
    }
    select.append(options);
  }

  let rotated = false;
  let frame;

  const draw = () => {
    const on = select.value !== "";
    tool.classList.toggle("previewing", on);
    document.documentElement.classList.toggle("size-previewing", on);
    stage.hidden = rotate.hidden = !on;
    // (the project pages' slim "On this page" bar manages its own on/off state)
    for (const part of document.body.children) if (part !== tool && !part.matches(".case-toc-bar")) part.inert = on;

    if (!on) {
      frame?.remove();
      frame = null;
      note.textContent = "";
      return;
    }

    let [width, height] = select.value.split("x").map(Number);
    if (rotated) [width, height] = [height, width];
    if (!frame) {
      frame = document.createElement("iframe");
      frame.name = "size-preview";
      frame.title = "Site preview";
      frame.src = location.href;
      holder.append(frame);
    }
    // Shrink sizes that are bigger than the window so the whole screen is always visible
    const scale = Math.min(1, (stage.clientWidth - 32) / width, (stage.clientHeight - 32) / height);
    frame.style.width = `${width}px`;
    frame.style.height = `${height}px`;
    frame.style.transform = `scale(${scale})`;
    holder.style.width = `${width * scale}px`;
    holder.style.height = `${height * scale}px`;
    const text = `${width} × ${height}, shown at ${Math.round(scale * 100)}%`;
    if (note.textContent !== text) note.textContent = text;
  };

  // Remember the choice, so refreshing the page keeps the same preview
  const save = () => {
    try { sessionStorage.setItem("size-preview", JSON.stringify([select.value, rotated])); } catch {}
  };
  try {
    const [value, turned] = JSON.parse(sessionStorage.getItem("size-preview")) ?? ["", false];
    select.value = value;
    if (select.selectedIndex < 0) select.value = "";
    rotated = turned;
  } catch {}

  select.addEventListener("change", () => { rotated = false; save(); draw(); });
  rotate.addEventListener("click", () => { rotated = !rotated; save(); draw(); });
  window.addEventListener("resize", draw);

  document.body.prepend(tool);
  draw();

  // Keep the navigation bar just below this menu while scrolling, and leave room for both when jumping to a section
  const header = document.querySelector(".site-header");
  const makeRoom = () => {
    const bar = tool.querySelector(".size-bar").offsetHeight;
    header.style.top = "";
    header.style.top = `${parseFloat(getComputedStyle(header).top) + bar}px`;
    // Share this menu's height (--debug-bar), so anything else that sticks under the navigation bar, and jumps to a section, leave room for it too
    document.documentElement.style.setProperty("--debug-bar", `${bar}px`);
  };
  makeRoom();
  window.addEventListener("resize", makeRoom);
  new ResizeObserver(makeRoom).observe(tool.querySelector(".size-bar"));
})();
