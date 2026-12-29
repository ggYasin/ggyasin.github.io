const motion = matchMedia("(prefers-reduced-motion: reduce)");
const layers = document.querySelector("#layers");
const skills = [...document.querySelectorAll("details")];
const links = [...document.querySelectorAll("nav a")];
const sections = links.map((a) => document.querySelector(a.hash));

layers.innerHTML = `<svg viewBox="0 0 310 284">
  <defs>
    <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
      <path d="M0 0h10v10" stroke="currentColor" stroke-width=".7"/>
    </pattern>
  </defs>
  ${skills
    .map(
      (_, i) => `<g style="--i:${i - 2}" data-layer="${i}">
    <g transform="translate(145 142) matrix(1 .44 -1 .44 0 0)">
      <rect x="-68" y="-68" width="136" height="136" rx="4" fill="#101011" stroke-width="1.2"/>
      <rect x="-67" y="-67" width="134" height="134" rx="4" fill="url(#grid)" stroke="none"/>
      <circle cx="58" cy="58" r="2" fill="currentColor"/>
    </g>
    <path d="M213 171h55l13-13h16" stroke-width="1"/>
    <circle cx="298" cy="158" r="2" fill="currentColor"/>
  </g>`,
    )
    .reverse()
    .join("")}
</svg>`;

function highlight(index) {
  layers
    .querySelectorAll("[data-layer]")
    .forEach((g) => g.classList.toggle("lit", +g.dataset.layer === index));
}
function restore() {
  highlight(skills.findIndex((skill) => skill.open));
}
restore();
skills.forEach((skill, i) => {
  const title = skill.querySelector("summary");
  title.addEventListener("pointerenter", () => highlight(i));
  title.addEventListener("pointerleave", restore);
  title.addEventListener("focus", () => highlight(i));
  title.addEventListener("blur", restore);
  skill.addEventListener("toggle", () => {
    if (skill.open)
      skills.forEach((other) => {
        if (other !== skill) other.open = false;
      });
    restore();
  });
});

const steps = [...document.querySelectorAll("article")];
function scrollState() {
  let index = 0;
  sections.forEach((section, i) => {
    if (section.getBoundingClientRect().top < innerHeight * 0.42) index = i;
  });
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) index = sections.length - 1;
  links.forEach((link, i) => {
    if (i === index) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
  steps.forEach((step, i) => {
    const top = step.getBoundingClientRect().top;
    const offset = innerWidth > 760 ? i * 0.085 : 0;
    const progress = (1 - top / innerHeight - offset) / 0.3;
    step.style.setProperty("--progress", Math.max(0, Math.min(1, progress)));
  });
  const visibility = (innerHeight - layers.getBoundingClientRect().top) / (innerHeight * 0.55);
  const spread = motion.matches ? 1 : Math.max(0, Math.min(1, visibility));
  layers.style.setProperty("--spread", 10 + 26 * spread + "px");
}
scrollState();
addEventListener("scroll", scrollState, { passive: true });
addEventListener("resize", scrollState);
motion.addEventListener("change", scrollState);
