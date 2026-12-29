// Draws the screen inside the sandboxed preview frame. It has no access to the
// app: it only receives the element tree and reports clicks, keys and checks.
(() => {
  const SVG = "http://www.w3.org/2000/svg";
  const BLOCKED = new Set(["script", "iframe", "frame", "object", "embed", "link", "meta", "base", "style"]);
  const PLACEHOLDER =
    "data:image/svg+xml," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a8f9b" stop-opacity=".34"/><stop offset="1" stop-color="#8a8f9b" stop-opacity=".1"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><g fill="none" stroke="#8a8f9b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".75"><rect x="166" y="122" width="68" height="56" rx="9"/><circle cx="186" cy="140" r="6"/><path d="M170 176l24-24 14 14 12-12 14 14"/></g></svg>',
    );
  const nonce = document.currentScript.nonce;
  const app = document.getElementById("app");
  const overlay = document.getElementById("overlay");
  const nodes = new Map();
  const view = { selected: null, pins: [], interactive: false, hovered: null };
  let spec = { root: "", elements: {} };
  /** Set once the view has moved to what a change added, so it moves only once. */
  let followed = false;

  const send = (message) => window.parent.postMessage(message, "*");

  function icon(name) {
    const pascal = String(name).replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
    const { icons, createElement } = window.lucide;
    return createElement(icons[pascal] || icons.Circle);
  }

  function setAttributes(node, props) {
    const before = node.kpProps || {};
    for (const name of Object.keys(before)) if (!(name in props)) node.removeAttribute(name);
    for (const [name, value] of Object.entries(props)) {
      if (before[name] !== value && !name.startsWith("on")) node.setAttribute(name, value);
    }
    node.kpProps = props;
  }

  function sync(key, parentSpace, seen) {
    const element = spec.elements[key];
    if (!element || seen.has(key)) return null;
    seen.add(key);
    let node = nodes.get(key);
    if (element.type === "#text") {
      if (!node || node.nodeType !== Node.TEXT_NODE) node = document.createTextNode("");
      if (node.nodeValue !== element.props.text) node.nodeValue = element.props.text;
      nodes.set(key, node);
      return node;
    }
    const tag = BLOCKED.has(element.type) ? "div" : element.type;
    const space = tag === "svg" || parentSpace === SVG ? SVG : null;
    if (!node || node.kpTag !== tag) {
      node = space ? document.createElementNS(space, tag) : document.createElement(tag);
      node.kpTag = tag;
      node.setAttribute("data-k", key);
      nodes.set(key, node);
    }
    setAttributes(node, element.props);
    if (tag === "img" && !element.props.src) node.setAttribute("src", PLACEHOLDER);
    if (element.props["data-icon"]) {
      if (node.kpIcon !== element.props["data-icon"]) node.replaceChildren(icon(element.props["data-icon"]));
      node.kpIcon = element.props["data-icon"];
      return node;
    }
    node.kpIcon = undefined;
    place(node, element.children.map((child) => sync(child, space, seen)).filter(Boolean));
    return node;
  }

  /** Moves only what is out of place, so unchanged elements are never repainted. */
  function place(parent, children) {
    children.forEach((child, i) => {
      if (parent.childNodes[i] !== child) parent.insertBefore(child, parent.childNodes[i] || null);
    });
    while (parent.childNodes.length > children.length) parent.lastChild.remove();
  }

  /** Brings the first added element into view, so a change below the fold is not missed. */
  function follow(before) {
    const added = [...nodes.keys()].find((key) => !before.has(key) && nodes.get(key).nodeType === Node.ELEMENT_NODE);
    if (!added) return;
    const node = nodes.get(added);
    const rect = node.getBoundingClientRect();
    followed = true;
    if (rect.top < innerHeight && rect.bottom > 0) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
  }

  function render(next) {
    const before = new Set(nodes.keys());
    spec = next.spec;
    for (const [name, value] of Object.entries(next.vars)) document.documentElement.style.setProperty(name, value);
    const seen = new Set();
    const top = spec.elements[spec.root]?.children ?? [];
    seen.add(spec.root);
    place(app, top.map((key) => sync(key, null, seen)).filter(Boolean));
    for (const key of [...nodes.keys()]) if (!seen.has(key)) nodes.delete(key);
    // A screen drawn from nothing is read from the top; only changes are followed.
    if (!next.follow) followed = false;
    else if (!followed && before.size) follow(before);
    draw();
  }

  function outline(key, color, badge) {
    const node = nodes.get(key);
    if (!node || !node.getBoundingClientRect) return;
    const rect = node.getBoundingClientRect();
    const box = document.createElement("div");
    box.setAttribute("data-outline", key);
    box.style.cssText = `position:absolute;pointer-events:none;border:2px solid ${color};border-radius:6px;left:${rect.left + scrollX - 3}px;top:${rect.top + scrollY - 3}px;width:${rect.width + 2}px;height:${rect.height + 2}px`;
    if (badge) {
      const label = document.createElement("span");
      label.textContent = badge;
      label.style.cssText = `position:absolute;left:-11px;top:-11px;width:22px;height:22px;border-radius:99px;display:grid;place-items:center;background:${color};color:#fff;font:600 12px system-ui`;
      box.append(label);
    }
    overlay.append(box);
  }

  function draw() {
    overlay.replaceChildren();
    if (view.interactive) return;
    const picked = view.pins.length ? view.pins : view.selected ? [view.selected] : [];
    if (view.hovered && !picked.includes(view.hovered)) outline(view.hovered, "#8a8f9b");
    // One picked element needs no number; several do, so a sentence can use them.
    picked.forEach((key, i) => outline(key, "#2f7df6", view.pins.length ? String(i + 1) : ""));
  }

  const keyAt = (target) => target.closest?.("[data-k]")?.getAttribute("data-k") ?? null;

  document.addEventListener(
    "click",
    (event) => {
      if (view.interactive) {
        // Links would leave the screen and the sandbox blocks form posts.
        if (event.target.closest?.("a, form button, form input[type=submit]")) event.preventDefault();
        const href = event.target.closest?.("a")?.getAttribute("href");
        if (href?.startsWith("#")) send({ type: "link", href });
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      send({ type: "click", key: keyAt(event.target), add: event.shiftKey || event.ctrlKey || event.metaKey });
    },
    true,
  );
  document.addEventListener("submit", (event) => event.preventDefault(), true);
  // Shift+click pins an element; it must not also select the text in between.
  document.addEventListener("mousedown", (event) => !view.interactive && event.shiftKey && event.preventDefault(), true);

  function hover(key) {
    if (key === view.hovered) return;
    view.hovered = key;
    send({ type: "hover", key });
    draw();
  }
  document.addEventListener("pointermove", (event) => !view.interactive && hover(keyAt(event.target)));
  document.documentElement.addEventListener("pointerleave", () => hover(null));

  document.addEventListener("keydown", (event) => {
    if (view.interactive && event.key !== "Escape") return;
    const { key, ctrlKey, metaKey, shiftKey } = event;
    if (key.startsWith("Arrow") && view.selected) event.preventDefault();
    send({ type: "key", key, ctrlKey, metaKey, shiftKey });
  });

  function overflowIssues() {
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= width + 1) return [];
    const wide = [...app.querySelectorAll("[data-k]")].filter((n) => n.getBoundingClientRect().right > width + 1);
    const outer = wide.find((n) => !wide.includes(n.parentElement)) ?? wide[0];
    return [{ id: "overflow", help: `Content is wider than a ${width}px screen`, impact: "serious", key: outer ? outer.getAttribute("data-k") : null }];
  }

  function loadAxe() {
    if (window.axe) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.nonce = nonce;
      script.src = "/api/vendor/axe.js";
      script.onload = resolve;
      script.onerror = () => reject(new Error("The accessibility checker did not load."));
      document.head.append(script);
    });
  }

  async function check() {
    try {
      await loadAxe();
      const { violations } = await window.axe.run(app, {
        resultTypes: ["violations"],
        // A screen under design is a fragment, not a whole site.
        rules: { region: { enabled: false }, "landmark-one-main": { enabled: false } },
      });
      const issues = violations.map((v) => ({
        id: v.id,
        help: v.nodes.length > 1 ? `${v.help} (${v.nodes.length} places)` : v.help,
        impact: v.impact,
        key: keyAt(document.querySelector(v.nodes[0].target[0]) ?? app),
      }));
      send({ type: "report", width: innerWidth, issues: [...overflowIssues(), ...issues] });
    } catch (error) {
      send({ type: "report", width: innerWidth, issues: [], error: error.message });
    }
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window.parent) return;
    const message = event.data;
    if (message.type === "render") render(message);
    else if (message.type === "view") {
      Object.assign(view, message.view);
      draw();
    } else if (message.type === "check") check();
    else if (message.type === "top") scrollTo(0, 0);
    else if (message.type === "unhover") hover(null);
  });

  new ResizeObserver(draw).observe(app);
  // Outlines are placed on the document, so they are redrawn as it scrolls inside.
  addEventListener("scroll", draw, true);
  addEventListener("resize", draw);
  send({ type: "ready" });
})();
