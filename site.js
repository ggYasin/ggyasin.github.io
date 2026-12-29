const motion = matchMedia("(prefers-reduced-motion: reduce)");
const links = [...document.querySelectorAll("nav a")];
const skills = [...document.querySelectorAll("details")];
const section = document.querySelector("#expertise");
const panel = document.querySelector(".panel");
const chapters = document.querySelector(".chapters");
const approach = document.querySelector("#approach");
const steps = [...document.querySelectorAll("article")];
const canvas = document.querySelector("canvas");
const figures = [{ figure: "Overview", poster: "knot" }, ...skills.map((s) => s.dataset)];
let active = -1;
let tab = -1;

function metrics() {
  const offset = parseFloat(getComputedStyle(panel).top);
  const start = scrollY + section.getBoundingClientRect().top - offset;
  const stride = (section.offsetHeight - panel.offsetHeight) / (skills.length - 0.35);
  return { start, stride };
}
function goTo(number) {
  const { start, stride } = metrics();
  const top = number ? start + (number - 1) * stride : 0;
  // A direct selection skips the intermediate chapters.
  scrollTo({ top, behavior: "instant" });
  scrollState();
}
skills.forEach((s, i) => {
  s.querySelector("summary").addEventListener("click", (e) => {
    e.preventDefault();
    goTo(i + 1);
  });
});
document.querySelector("#prev").onclick = () => goTo((active + figures.length - 1) % figures.length);
document.querySelector("#next").onclick = () => goTo((active + 1) % figures.length);

function syncFigure(index) {
  if (index === active) return;
  active = index;
  skills.forEach((skill, i) => (skill.open = i === Math.max(0, index - 1)));
  document.querySelector("#num").textContent = "Fig. 0" + index;
  document.querySelector("#shape").textContent = figures[index].figure;
  canvas.dispatchEvent(new CustomEvent("chapter", { detail: index }));
}

function scrollState() {
  const { start, stride } = metrics();
  const progress = (scrollY - start) / stride;
  const index = progress < -0.55 ? 0 : Math.min(skills.length, Math.floor(progress + 0.5) + 1);
  const current =
    approach.getBoundingClientRect().top < innerHeight * 0.42 ||
    scrollY + innerHeight >= document.documentElement.scrollHeight - 2
      ? 2
      : Number(index > 0);
  if (current !== tab) {
    tab = current;
    links.forEach((link, i) => {
      if (i === tab) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  syncFigure(index);
  const open = skills[Math.max(0, index - 1)];
  const fraction = Math.min(1, Math.max(0, progress - index + 1.5));
  panel.style.setProperty("--read", index ? fraction : 0);
  // On short screens, center the open text within the sticky viewport.
  const excess = Math.max(0, (chapters.offsetHeight - panel.clientHeight) / 2 + 8);
  const center = chapters.offsetHeight / 2 - open.offsetTop - open.offsetHeight / 2;
  const shift = Math.min(excess, Math.max(-excess, center));
  chapters.style.setProperty("--shift", shift + "px");
  steps.forEach((step, i) => {
    const top = step.getBoundingClientRect().top;
    const offset = innerWidth > 760 ? i * 0.085 : 0;
    step.style.setProperty("--progress", Math.max(0, Math.min(1, (1 - top / innerHeight - offset) / 0.3)));
  });
}
let scheduled = false;
function refresh() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    scrollState();
  });
}
scrollState();
addEventListener("scroll", refresh, { passive: true });
addEventListener("resize", refresh);
document.fonts.ready.then(refresh);
new ResizeObserver(refresh).observe(chapters);
motion.addEventListener("change", refresh);
