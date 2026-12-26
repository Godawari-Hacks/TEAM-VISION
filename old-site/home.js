// The globe intro and the pages behind it (Analyzer, Scam Library, Recovery and so on).
// The address decides which one shows, so Back returns to the last page and a reload stays on this one.
// This runs without Three.js, so Enter Now still works if the 3D library cannot load.

(() => {
  const FLIGHT_MS = 1800;
  const root = document.documentElement;
  const enter = document.querySelector(".enter-btn");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let timer = 0;

  const pages = [...document.querySelectorAll(".page")];
  const navLinks = document.querySelectorAll("#site-nav a");
  const homeTitle = document.title;
  let current;

  // "#recovery" opens that page. "" means the globe. "#contact" opens About, where the contact details are.
  // An unknown address opens the analyzer.
  function wanted() {
    const name = location.hash.slice(1);
    if (!name || name === "home") return "";
    return document.getElementById(name)?.closest(".page")?.dataset.name || "analyzer";
  }

  // The title a screen reader starts from. The admin page has two, and only one shows.
  const heading = () => [...document.querySelectorAll(`.page[data-name="${current}"] h1`)].find((title) => title.offsetParent);

  function show() {
    clearTimeout(timer);
    document.body.classList.remove("is-entering");
    const name = wanted();
    if (!name) document.dispatchEvent(new CustomEvent("scamshield:land"));
    if (name === current) return;

    const first = current === undefined;
    current = name;
    root.classList.toggle("in-app", Boolean(name));
    root.dataset.page = name;
    const page = pages.find((item) => item.dataset.name === name);
    document.title = page ? `${page.dataset.title} | ScamShield` : homeTitle;
    navLinks.forEach((link) => {
      if (link.hash === `#${name}`) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    if (first) return;

    window.scrollTo({ top: 0, behavior: "instant" });
    if (page?.contains(document.activeElement)) return; // The link already chose a place, such as the Video tab.
    (name ? heading() : enter)?.focus({ preventScroll: true });
  }

  // The address stays the same, because #main is not a page.
  document.querySelector(".skip-link").addEventListener("click", (event) => {
    event.preventDefault();
    heading()?.focus();
  });

  const fly = (event) => {
    // Ctrl, Cmd, Shift and Alt clicks keep their normal browser behaviour.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (document.body.classList.contains("is-entering")) return;

    document.body.classList.add("is-entering");
    const duration = reducedMotion.matches ? 250 : FLIGHT_MS;
    if (!reducedMotion.matches) {
      document.dispatchEvent(new CustomEvent("scamshield:fly", { detail: { duration } }));
    }
    timer = setTimeout(() => {
      location.hash = "analyzer";
    }, duration);
  };
  document.querySelectorAll("[data-fly]").forEach((link) => link.addEventListener("click", fly));

  // Small screens: the links open from a menu button.
  const menu = document.querySelector(".splash-menu");
  const setMenu = (open) => menu.setAttribute("aria-expanded", String(open));
  menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || menu.getAttribute("aria-expanded") !== "true") return;
    setMenu(false);
    menu.focus();
  });

  show();
  window.addEventListener("hashchange", show);
  window.addEventListener("pageshow", (event) => event.persisted && show());

  // Fetch the analyzer's fonts early so its text does not change shape when it appears.
  document.fonts.load("400 1rem Lato");
  document.fonts.load("700 1rem Lato");
})();
