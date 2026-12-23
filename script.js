// Hero artwork: drag, tap, or use the arrow keys to wipe from wireframe to finished screen.
const reveal = document.querySelector(".reveal");

if (reveal) {
  const handle = reveal.querySelector(".reveal-handle");
  const finishedLabel = reveal.querySelector(".is-finished");
  const wireframeLabel = reveal.querySelector(".is-wireframe");
  let value = parseFloat(getComputedStyle(reveal).getPropertyValue("--at")); // the starting spot is set in styles.css
  let start = null; // where a press began, while it's still held

  function moveTo(next) {
    value = Math.min(100, Math.max(0, next));
    const width = reveal.clientWidth;
    const edge = Math.min(50, (30 / width) * 100); // keeps the handle fully on the artwork
    if (value < edge / 2) value = 0;
    if (value > 100 - edge / 2) value = 100;
    const shown = Math.round(value);

    // At either end the wipe covers everything, while the handle stays in reach
    reveal.style.setProperty("--at", `${value}%`);
    reveal.querySelector(".reveal-track").style.setProperty("--at", `${Math.min(100 - edge, Math.max(edge, value))}%`);
    if (value === 100 && !reveal.classList.contains("complete")) hop();
    reveal.classList.toggle("complete", value === 100);
    reveal.classList.toggle("at-end", value === 0 || value === 100);
    handle.setAttribute("aria-valuenow", shown);
    handle.setAttribute("aria-valuetext", `${shown}% finished`);
    fitLabels();
  }

  // Hide a label when its side gets too narrow for it
  function fitLabels() {
    const x = (reveal.clientWidth * value) / 100;
    reveal.classList.toggle("hide-finished", value === 100 || x < finishedLabel.offsetWidth + 24);
    reveal.classList.toggle("hide-wireframe", value === 0 || reveal.clientWidth - x < wireframeLabel.offsetWidth + 24);
  }

  const percentAt = (event) => {
    const box = reveal.getBoundingClientRect();
    return ((event.clientX - box.left) / box.width) * 100;
  };

  reveal.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || start) return;
    start = { id: event.pointerId, x: event.clientX };
    reveal.setPointerCapture(event.pointerId);
    reveal.classList.add("touched");
    // With a finger, wait to see whether it's a swipe, a tap, or just scrolling the page
    if (event.pointerType === "mouse" && !handle.contains(event.target)) moveTo(percentAt(event));
  });

  reveal.addEventListener("pointermove", (event) => {
    if (!start || event.pointerId !== start.id) return;
    if (!reveal.classList.contains("dragging") && Math.abs(event.clientX - start.x) < 4) return;
    reveal.classList.add("dragging");
    moveTo(percentAt(event));
  });

  reveal.addEventListener("pointerup", (event) => {
    if (!start || event.pointerId !== start.id) return;
    const onHandle = Math.abs(event.clientX - handle.getBoundingClientRect().left - 26) < 26;
    if (!reveal.classList.contains("dragging") && !onHandle) moveTo(percentAt(event));
    stop();
  });
  reveal.addEventListener("pointercancel", stop);

  function stop() {
    start = null;
    reveal.classList.remove("dragging");
  }

  handle.addEventListener("keydown", (event) => {
    const next = {
      ArrowRight: value + 5, ArrowUp: value + 5, ArrowLeft: value - 5, ArrowDown: value - 5,
      PageUp: value + 20, PageDown: value - 20, Home: 0, End: 100,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    reveal.classList.add("touched");
    moveTo(next);
  });

  // The character hops 3 times as the page opens, then once when the artwork is pointed at, tapped, or finished
  const heroes = [...reveal.querySelectorAll(".reveal-hero")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  function hop() {
    if (calm.matches || reveal.classList.contains("intro")) return;
    const shown = heroes.filter((hero) => hero.getClientRects().length); // only the drawing for this screen size
    if (shown.some((hero) => hero.classList.contains("hop"))) return; // let a hop finish first
    shown.forEach((hero) => hero.classList.add("hop"));
  }
  heroes.forEach((hero) => hero.addEventListener("animationend", () => {
    reveal.classList.remove("intro");
    heroes.forEach((each) => each.classList.remove("hop"));
  }));
  if (!calm.matches) reveal.classList.add("intro");
  reveal.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") hop(); });
  reveal.addEventListener("pointerdown", hop);

  window.addEventListener("resize", () => moveTo(value));
  moveTo(value);
}

// Work section: the filter buttons, and the rows that expand.
const projectList = document.querySelector(".projects");

if (projectList) {
  // Newest first, whatever order they're listed in
  // Years can be "2014" or a range like "2015–2020": sort by the last year, then the first, newest first
  // Projects without a year yet ("[Year]") go at the bottom
  const yearsOf = (project) => project.querySelector(".project-year").textContent.match(/\d{4}/g)?.map(Number) ?? [0];
  const projects = [...projectList.querySelectorAll(".project")].sort((a, b) => {
    const [x, y] = [yearsOf(a), yearsOf(b)];
    return y.at(-1) - x.at(-1) || y[0] - x[0];
  });
  projectList.append(...projects);

  const filters = [...document.querySelectorAll(".filter")];
  const status = document.querySelector('.work [role="status"]');
  document.querySelector(".filter-count").textContent = projects.length;

  // The filter icon shows and hides the filter buttons
  const filterToggle = document.querySelector(".filter-toggle");
  const filterGroup = document.querySelector(".filters");
  const belowFilters = document.querySelectorAll(".archive, .preview-hint, .work ~ .section, .site-footer");
  const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  filterToggle.addEventListener("click", () => {
    const archive = belowFilters[0];
    const before = archive.getBoundingClientRect().top;
    const opening = filterToggle.getAttribute("aria-expanded") === "false";
    filterToggle.setAttribute("aria-expanded", String(opening));

    // When the buttons take several rows, glide the content below to its new place instead of jumping
    for (const item of belowFilters) for (const glide of item.getAnimations()) glide.cancel();
    const shift = before - archive.getBoundingClientRect().top;
    if (!shift || lessMotion.matches) return;
    for (const item of belowFilters) {
      item.animate([{ transform: `translateY(${shift}px)` }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(0.33, 1, 0.68, 1)" });
    }
  });

  // Note how far each button is from the icon, so it can slide behind it.
  // First, if the buttons can't all fit on one line, set them out as two even rows of two.
  new ResizeObserver(() => {
    filterGroup.classList.remove("two-rows");
    const rows = () => new Set(filters.map((filter) => filter.offsetTop)).size;
    if (rows() > 1) {
      filterGroup.classList.add("two-rows");
      if (rows() > 2) filterGroup.classList.remove("two-rows");
    }
    for (const filter of filters) {
      filter.style.setProperty("--x", `${filter.offsetLeft}px`);
      filter.style.setProperty("--y", `${filter.offsetTop}px`);
    }
  }).observe(filterGroup);

  for (const filter of filters) {
    filter.addEventListener("click", () => {
      for (const other of filters) other.setAttribute("aria-pressed", String(other === filter));

      openOnly(null);
      const type = filter.dataset.filter;
      filterToggle.dataset.filter = type;
      filterToggle.setAttribute("aria-label", type === "all" ? "Filter projects" : `Filter projects, now showing ${filter.textContent}`);
      for (const project of projects) project.hidden = type !== "all" && !project.querySelector(`.project-row [data-type="${type}"]`);

      const shown = projects.filter((project) => !project.hidden).length;
      status.textContent = `Showing ${shown} ${shown === 1 ? "project" : "projects"}`;

      // Restart the quick entrance animation
      projectList.classList.remove("filtered");
      void projectList.offsetWidth;
      projectList.classList.add("filtered");
    });
  }

  // When a project above closes, everything below moves up. On touch screens, keep the tapped project where it was
  // on screen while that happens, so it doesn't slide away. Stops as soon as the visitor scrolls or touches the screen.
  const holdInPlace = (project) => {
    const top = project.getBoundingClientRect().top;
    const until = performance.now() + 450;
    let stopped = false;
    const stop = () => { stopped = true; };
    window.addEventListener("touchstart", stop, { once: true, passive: true });
    window.addEventListener("wheel", stop, { once: true, passive: true });
    const step = () => {
      if (stopped) return;
      window.scrollBy({ top: project.getBoundingClientRect().top - top, behavior: "instant" });
      if (performance.now() < until) requestAnimationFrame(step);
      else { window.removeEventListener("touchstart", stop); window.removeEventListener("wheel", stop); }
    };
    requestAnimationFrame(step);
  };

  const setOpen = (project, open) => {
    project.classList.toggle("open", open);
    project.querySelector(".project-title button").setAttribute("aria-expanded", String(open));
  };
  const openOnly = (chosen) => {
    for (const project of projects) setOpen(project, project === chosen);
  };

  // With a mouse, rows open on hover. The tiny wait stops rows from opening as the mouse just passes over them.
  const canHover = window.matchMedia("(min-width: 37.5em) and (hover: hover)");
  // Tablets and computers share the card layout where closed rows are all one height
  const wideLayout = window.matchMedia("(min-width: 37.5em)");
  let hoverTimer;
  const hoverTo = (project) => {
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => openOnly(project), 70);
  };
  projectList.addEventListener("pointerleave", (event) => {
    if (canHover.matches && event.pointerType === "mouse") hoverTo(null);
  });

  for (const project of projects) {
    const button = project.querySelector(".project-title button");
    const view = project.querySelector(".detail-view");

    view.setAttribute("aria-label", `View Project: ${button.textContent}`);

    // On computers, the role appears just above the studio when the card opens (a copy, so it only needs editing in one place)
    const role = project.querySelector(".detail-role").cloneNode(true);
    role.className = "row-role";
    role.setAttribute("aria-hidden", "true");
    project.querySelector(".project-row .project-studio").append(role);

    project.addEventListener("pointerenter", (event) => {
      if (canHover.matches && event.pointerType === "mouse") hoverTo(project);
    });
    // Tap, or Enter on a keyboard. Only one project is open at a time: opening one closes any other.
    button.addEventListener("click", () => {
      if (project.classList.contains("open")) return openOnly(null);
      const closingAbove = projects.some((other) => other.classList.contains("open") && other.compareDocumentPosition(project) & Node.DOCUMENT_POSITION_FOLLOWING);
      openOnly(project);
      if (!canHover.matches && closingAbove) holdInPlace(project);
    });
    // Links still set to "#" do nothing until they get a real address
    view.addEventListener("click", (event) => {
      if (view.getAttribute("href") === "#") event.preventDefault();
    });
  }

  canHover.addEventListener("change", () => openOnly(null));

  // On tablets and computers, make every closed row as tall as the tallest one (counting projects hidden by a filter too,
  // so the height doesn't change when filtering). Measured again when the window or text size changes.
  const sizeRows = () => {
    projectList.style.removeProperty("--row-height");
    for (const project of projects) project.style.removeProperty("--foot"), project.style.removeProperty("--head");
    if (!wideLayout.matches) return;
    let tallest = 0;
    for (const project of projects) {
      const wasHidden = project.hidden;
      project.hidden = false;
      const row = project.querySelector(".project-row");
      const top = row.getBoundingClientRect().top;
      for (const part of row.children) {
        tallest = Math.max(tallest, part.getBoundingClientRect().bottom + parseFloat(getComputedStyle(part).marginBottom) - top);
      }
      project.hidden = wasHidden;
    }
    projectList.style.setProperty("--row-height", `${Math.ceil(tallest)}px`);
    // How much room each card's role, studio, and title take at the bottom (more when they wrap onto two lines),
    // so the description above them always leaves a clear gap
    for (const project of projects) {
      const wasHidden = project.hidden;
      project.hidden = false;
      const row = project.querySelector(".project-row");
      const role = project.querySelector(".row-role");
      if (role) project.style.setProperty("--foot", `${Math.ceil(row.getBoundingClientRect().bottom - role.getBoundingClientRect().top)}px`);
      // ...and how far down the tags reach (further when they wrap), so the description starts below them
      const tags = project.querySelector(".project-tags");
      if (tags) project.style.setProperty("--head", `${Math.ceil(tags.getBoundingClientRect().bottom - row.getBoundingClientRect().top)}px`);
      project.hidden = wasHidden;
    }
  };

  // On tablets and computers, each card's image is pinned to its top-right corner at one fixed size: big enough to fill the card when it's open.
  // Closed, the card shows the top strip of it; opening the card uncovers more, downward. On narrow cards, which open taller,
  // the closed image is scaled down (--closed-scale) to the same framing as on computers, and grows as the card opens.
  const sizeImages = () => {
    for (const project of projects) {
      const image = project.querySelector(".project-image");
      if (!image) continue;
      // Phones don't show the image, so it needs no measuring
      if (!wideLayout.matches) {
        image.style.removeProperty("width");
        image.style.removeProperty("height");
        image.style.removeProperty("--closed-scale");
        continue;
      }
      const wasHidden = project.hidden;
      const wasOpen = project.classList.contains("open");
      project.hidden = false;
      // Briefly measure the card in its open state, with animations switched off. This happens between screen updates, so nothing flickers.
      project.classList.add("measuring", "open");
      const width = project.clientWidth;
      const height = project.clientHeight;
      if (!wasOpen) project.classList.remove("open");
      void project.offsetHeight;
      project.classList.remove("measuring");
      project.hidden = wasHidden;
      const ratio = image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 16 / 9;
      const imageWidth = Math.max(width, height * ratio);
      image.style.width = `${Math.ceil(imageWidth)}px`;
      image.style.height = `${Math.ceil(imageWidth / ratio)}px`;
      const closedHeight = parseFloat(projectList.style.getPropertyValue("--row-height")) || 0;
      image.style.setProperty("--closed-scale", Math.min(1, Math.max(width, (closedHeight + 2) * ratio) / imageWidth));
    }
  };
  for (const image of projectList.querySelectorAll(".project-image")) image.addEventListener("load", sizeImages);

  const sizeAll = () => {
    sizeRows();
    sizeImages();
  };
  sizeAll();
  document.fonts.ready.then(sizeAll);
  canHover.addEventListener("change", sizeAll);
  wideLayout.addEventListener("change", sizeAll);
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(sizeAll, 100);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") openOnly(null);
  });
}

// About and Contact sections: copy the email address, and confirm it on the button.
for (const copyEmail of document.querySelectorAll(".copy-email")) {
  const label = copyEmail.textContent;
  const status = copyEmail.parentElement.querySelector('[role="status"]');
  let resetTimer;

  copyEmail.addEventListener("click", async () => {
    const email = copyEmail.dataset.email;
    let message = "Email Copied!";
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      message = email; // If the browser blocks copying, show the address instead
    }
    copyEmail.textContent = message;
    status.textContent = message;
    clearTimeout(resetTimer);
    if (message === email) return;
    resetTimer = setTimeout(() => {
      copyEmail.textContent = label;
      status.textContent = "";
    }, 2500);
  });
}

// Phones: the Menu button opens and closes the navigation links as a drop-down.
// It closes when a link is chosen, when Escape is pressed, when tapping elsewhere, or when the screen gets wider.
const menuButton = document.querySelector(".menu-toggle");
const menuLinks = document.querySelector(".nav-links");
const setMenu = (open) => {
  menuButton.setAttribute("aria-expanded", String(open));
  menuLinks.classList.toggle("is-open", open);
};
menuButton.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true"));
menuLinks.addEventListener("click", (event) => { if (event.target.closest("a")) setMenu(false); });
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuLinks.classList.contains("is-open")) { setMenu(false); menuButton.focus(); }
});
document.addEventListener("click", (event) => { if (!event.target.closest(".nav")) setMenu(false); });
matchMedia("(max-width: 680px)").addEventListener("change", () => setMenu(false));

// Keep --nav (the space kept clear for the bar when jumping to a section) equal to the bar's real height,
// which grows if a visitor enlarges their text.
const header = document.querySelector(".site-header");
new ResizeObserver(() => document.documentElement.style.setProperty("--nav", `${header.offsetHeight}px`)).observe(header);

// Navigation: underline the link for the section being viewed (the one crossing a line 30% down the screen).
// Contact is short and may never reach that line, so it counts as being viewed once the page is scrolled to the end.
const sections = [...document.querySelectorAll(".section")];
const markSection = () => {
  const line = window.innerHeight * 0.3;
  const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const current = atEnd ? sections.at(-1) : sections.find((section) => {
    const box = section.getBoundingClientRect();
    return box.top <= line && box.bottom > line;
  });
  for (const section of sections) {
    const link = document.querySelector(`.nav-links a[href="#${section.id}"]`);
    if (section === current) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
};

window.addEventListener("scroll", markSection, { passive: true });
window.addEventListener("resize", markSection);
new ResizeObserver(markSection).observe(document.body);

// Project pages: in the "On this page" list, mark the section being read (the last one whose top has passed a line 30% down the screen).
// On phones, tablets and small windows (see styles.css), a slim copy of the list (the bar) slides down under the navigation bar
// once the list itself has scrolled out of view, and slides away again on scrolling back up to it.
const tocLinks = [...document.querySelectorAll(".case-toc a")];
if (tocLinks.length) {
  const caseSections = tocLinks.map((link) => document.querySelector(link.hash));
  const toc = document.querySelector(".case-toc");
  const header = document.querySelector(".site-header");
  const asBar = window.matchMedia("(max-width: 69.99em)");
  const calmerBar = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Build the bar: a copy of the list's links in one row, between ‹ and › buttons
  const bar = document.createElement("nav");
  bar.className = "case-toc-bar";
  bar.setAttribute("aria-label", "Jump to section");
  bar.inert = true; // out of reach (keyboard, screen readers) while it's hidden
  const track = document.createElement("div");
  track.className = "case-toc-track";
  const row = toc.querySelector("ol").cloneNode(true);
  track.append(row);
  const inner = document.createElement("div");
  inner.className = "wrap";
  inner.append(track);
  bar.append(inner);
  header.after(bar);
  const barLinks = [...row.querySelectorAll("a")];

  // Slide the bar's row sideways so a link is in view; this only moves the bar, never the page
  const showInBar = (link, instant) => {
    const left = link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: instant || calmerBar.matches ? "auto" : "smooth" });
  };

  // ‹ and › slide the row to show more sections. Each only shows while there are more sections off its side. They're
  // skipped by the Tab key and hidden from screen readers, since the links themselves are reachable and focusing one
  // brings it into view.
  const arrow = (dir) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `case-toc-arrow case-toc-${dir}`;
    button.tabIndex = -1;
    button.setAttribute("aria-hidden", "true");
    button.innerHTML = `<svg viewBox="0 0 24 24"><path d="${dir === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    button.addEventListener("click", () => {
      row.scrollBy({ left: (dir === "prev" ? -1 : 1) * row.clientWidth * 0.7, behavior: calmerBar.matches ? "auto" : "smooth" });
    });
    track.append(button);
    return button;
  };
  const prev = arrow("prev");
  const next = arrow("next");
  const updateArrows = () => {
    // A few pixels of slack: browsers can stop a sideways scroll just short of the very end
    prev.hidden = row.scrollLeft <= 8;
    next.hidden = row.scrollLeft + row.clientWidth >= row.scrollWidth - 8;
  };
  row.addEventListener("scroll", updateArrows, { passive: true });
  new ResizeObserver(updateArrows).observe(row);

  const markReading = () => {
    const line = window.innerHeight * 0.3;
    const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    let current = atEnd ? caseSections.at(-1) : null;
    if (!atEnd) for (const section of caseSections) if (section.getBoundingClientRect().top <= line) current = section;
    tocLinks.forEach((link, i) => {
      const twin = barLinks[i];
      if (caseSections[i] === current) {
        if (!twin.hasAttribute("aria-current")) showInBar(twin);
        link.setAttribute("aria-current", "location");
        twin.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
        twin.removeAttribute("aria-current");
      }
    });
  };

  // Show the bar once the bottom of the list has passed under the navigation bar
  const updateBar = () => {
    const shown = asBar.matches && toc.getBoundingClientRect().bottom <= header.getBoundingClientRect().bottom;
    if (shown && !bar.classList.contains("is-shown")) {
      const current = row.querySelector("a[aria-current]");
      if (current) showInBar(current, true);
    }
    bar.classList.toggle("is-shown", shown);
    bar.inert = !shown;
  };

  // Keep --toc-bar equal to the bar's height, so jumping to a section leaves its heading clear of both bars
  new ResizeObserver(() => document.documentElement.style.setProperty("--toc-bar", `${bar.offsetHeight}px`)).observe(bar);
  const onScroll = () => { markReading(); updateBar(); };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  asBar.addEventListener("change", onScroll);
  onScroll();
  updateArrows();
}

// Project pages: tapping an image, or its "View full size" link, opens it in the theater view (see the <dialog> at the bottom of the page).
// Close with the X, Escape, or a tap on the dark scrim. Cmd/Ctrl-click still opens the image in a new tab.
const theater = document.querySelector(".theater");
if (theater) {
  const picture = theater.querySelector(".theater-image");
  const stage = theater.querySelector(".theater-stage");
  const caption = theater.querySelector(".theater-caption");
  const calmerTheater = window.matchMedia("(prefers-reduced-motion: reduce)");
  let closeTimer;

  // Only offer zooming when the image has noticeably more detail than fits on screen
  const checkZoom = () => {
    theater.classList.toggle("can-zoom", !theater.classList.contains("zoomed") && picture.naturalWidth > picture.clientWidth * 1.15);
  };
  picture.addEventListener("load", checkZoom);

  const openTheater = (link) => {
    const figure = link.closest("figure");
    clearTimeout(closeTimer);
    theater.classList.remove("closing", "zoomed", "can-zoom");
    picture.style.removeProperty("width");
    picture.alt = figure.querySelector(".case-zoom img").alt;
    picture.src = link.getAttribute("href");
    caption.textContent = figure.querySelector("figcaption > span")?.textContent ?? "";
    if (!theater.open) theater.showModal();
    stage.scrollTo(0, 0);
    if (picture.complete) requestAnimationFrame(checkZoom);
  };

  const closeTheater = () => {
    if (!theater.open || theater.classList.contains("closing")) return;
    theater.classList.add("closing");
    closeTimer = setTimeout(() => theater.close(), calmerTheater.matches ? 0 : 160);
  };
  theater.addEventListener("close", () => theater.classList.remove("closing"));

  document.addEventListener("click", (event) => {
    const link = event.target.closest("a.case-zoom, a.case-full");
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openTheater(link);
  });

  theater.querySelector(".theater-close").addEventListener("click", closeTheater);
  theater.addEventListener("cancel", (event) => { event.preventDefault(); closeTheater(); }); // Escape
  theater.addEventListener("click", (event) => {
    if (!event.target.closest(".theater-image, .theater-close")) closeTheater(); // a tap on the scrim
  });

  // Click or tap the image to see it at full size (scroll to look around), and again to fit it back on screen.
  // The spot that was clicked stays under the pointer.
  picture.addEventListener("click", (event) => {
    const zoomed = theater.classList.contains("zoomed");
    if (!zoomed && !theater.classList.contains("can-zoom")) return;
    const box = picture.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    theater.classList.toggle("zoomed", !zoomed);
    if (zoomed) picture.style.removeProperty("width");
    else picture.style.width = `${picture.naturalWidth}px`;
    checkZoom();
    if (!zoomed) {
      stage.scrollLeft = x * picture.offsetWidth - (event.clientX - stage.getBoundingClientRect().left);
      stage.scrollTop = y * picture.offsetHeight - (event.clientY - stage.getBoundingClientRect().top);
    }
  });
  window.addEventListener("resize", () => { if (theater.open) checkZoom(); });
}

// Project pages: short, silent prototype clips play on a loop while at least half on screen, and pause when scrolled away.
// They don't play by themselves for visitors who ask for less motion, or once the visitor has paused one.
const clips = document.querySelectorAll("video[data-autoplay]");
if (clips.length) {
  const calmer = window.matchMedia("(prefers-reduced-motion: reduce)");
  const watcher = new IntersectionObserver((entries) => {
    for (const { target: clip, isIntersecting } of entries) {
      if (isIntersecting && !calmer.matches && !clip.dataset.userPaused) clip.play().catch(() => {});
      else if (!isIntersecting && !clip.paused) {
        clip.dataset.autoPaused = "true";
        clip.pause();
      }
    }
  }, { threshold: 0.5 });
  for (const clip of clips) {
    clip.addEventListener("pause", () => {
      if (clip.dataset.autoPaused) delete clip.dataset.autoPaused;
      else clip.dataset.userPaused = "true";
    });
    clip.addEventListener("play", () => delete clip.dataset.userPaused);
    watcher.observe(clip);
  }
}
