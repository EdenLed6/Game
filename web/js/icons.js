// icons.js — inline SVG icons and the red-ink marks of a Japanese teacher.
//
// In Japan a circle (maru) means "correct", and excellent work earns a flower
// drawn around it (hanamaru). The app stamps the same marks.

const SVG = "http://www.w3.org/2000/svg";

function svg(viewBox, inner, cls) {
  const node = document.createElementNS(SVG, "svg");
  node.setAttribute("viewBox", viewBox);
  node.setAttribute("aria-hidden", "true");
  node.setAttribute("class", cls);
  node.innerHTML = inner;
  return node;
}

const SHAPES = {
  volume: '<path d="M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5z" fill="currentColor" stroke-linejoin="round"/><path d="M15.3 8.8a4.6 4.6 0 0 1 0 6.4M17.9 6.2a8.2 8.2 0 0 1 0 11.6"/>',
  slow: '<path d="M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5z" fill="currentColor" stroke-linejoin="round"/><path d="M15.6 12h.01M18.4 12h.01M21.2 12h.01" stroke-width="2.4"/>',
  mic: '<rect x="8.7" y="2.8" width="6.6" height="11.4" rx="3.3" fill="currentColor"/><path d="M5.4 11.2a6.6 6.6 0 0 0 13.2 0M12 17.8v3.4M8.6 21.2h6.8"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2.4" fill="currentColor"/>',
  eye: '<path d="M2.6 12S6 5.8 12 5.8 21.4 12 21.4 12 18 18.2 12 18.2 2.6 12 2.6 12z"/><circle cx="12" cy="12" r="2.9" fill="currentColor"/>',
  keyboard: '<rect x="2.6" y="6" width="18.8" height="12" rx="2.4"/><path d="M6.4 10h.01M10.2 10h.01M14 10h.01M17.8 10h.01M8.2 14.2h7.6"/>',
  tiles: '<rect x="3" y="5.4" width="8" height="5.6" rx="1.6"/><rect x="13" y="5.4" width="8" height="5.6" rx="1.6"/><rect x="6.6" y="13.4" width="10.8" height="5.6" rx="1.6"/>',
  check: '<path d="M5 12.8l4.6 4.6L19.2 7.4" stroke-width="2.8"/>',
  play: '<path d="M8 5.6v12.8L18.6 12z" fill="currentColor" stroke-linejoin="round"/>',
  pause: '<path d="M8.4 6v12M15.6 6v12" stroke-width="3.4"/>',
  expand: '<path d="M9 4.4H4.4V9M15 4.4h4.6V9M9 19.6H4.4V15M15 19.6h4.6V15"/>',
};

export const icon = (name) => svg("0 0 24 24",
  `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${SHAPES[name]}</g>`, "ico");

// One loose brush circle; the ends overlap the way a quick pen stroke does.
export const maru = () => svg("0 0 100 100",
  '<path class="ink" pathLength="1" d="M58 9C30 4 8 24 9 51c1 26 21 41 43 40 25-1 41-21 39-44C89 24 70 8 44 12"/>', "maru");

function petals() {
  const n = 8, c = 100, inner = 60, outer = 98;
  const at = (r, a) => `${(c + r * Math.cos(a)).toFixed(1)} ${(c + r * Math.sin(a)).toFixed(1)}`;
  let d = `M${at(inner, -Math.PI / 2)}`;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n, step = (2 * Math.PI) / n;
    d += `C${at(outer + 6, a + step * 0.05)} ${at(outer + 6, a + step * 0.95)} ${at(inner, a + step)}`;
  }
  return d;
}

export const hanamaru = () => svg("0 0 200 200",
  '<path class="ink ink--1" pathLength="1" d="M101 97c5-6 14-1 12 7-3 11-20 12-26 1-7-14 5-29 21-28 20 1 31 20 25 38-7 20-32 27-50 15-20-13-23-41-7-58 14-14 36-17 53-7"/>'
  + `<path class="ink ink--2" pathLength="1" d="${petals()}"/>`, "hanamaru");
