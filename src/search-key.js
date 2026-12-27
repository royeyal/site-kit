// The / key goes to the search, from anywhere on the page but another field.

const TYPING =
  'input:not([type=radio], [type=checkbox], [type=range]), select, textarea';

/** With a Hebrew keyboard the same key types a period, so its place counts too. */
const isSlash = ({ key, code, shiftKey }) =>
  key === '/' || (code === 'Slash' && !shiftKey);

/** What is in the field already is selected, so typing replaces it. */
export function setUpSearchKey(input) {
  document.addEventListener('keydown', (event) => {
    if (!isSlash(event) || event.metaKey || event.ctrlKey || event.altKey)
      return;
    if (event.target.closest?.(TYPING)) return;
    if (document.querySelector('dialog[open]')) return;
    event.preventDefault();
    input.focus();
    input.select();
  });
}
