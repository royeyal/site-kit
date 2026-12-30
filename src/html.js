// Small helpers for markup that is written as text.
const CODES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
/** For everything that somebody typed. Nothing at all becomes an empty text. */
export const esc = (text) =>
  String(text ?? '').replace(/[&<>"]/g, (c) => CODES[c]);
/** An icon from a <symbol id="i-name"> in the page. */
export const icon = (name) =>
  `<svg aria-hidden="true"><use href="#i-${name}" /></svg>`;
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [
  ...root.querySelectorAll(selector),
];
