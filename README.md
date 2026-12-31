# site-kit

Small modules shared by my own sites. Behavior and a few measurements: every site has its own look and brings its own CSS. Plain JavaScript. Only `worker/access.js` needs a package, `jose`, and only the site that uses it has to install it.

### In the browser

| Module          | What it does                                                                                                                                                                                                                                                                                         |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sheet.js`      | `setUpSheet(element, { enabled, onClose })`: swipe a bottom sheet down to close it                                                                                                                                                                                                                   |
| `html.js`       | `esc(text)`, `icon(name)`, `$` and `$$`: for markup that is written as text                                                                                                                                                                                                                          |
| `sheet.css`     | Where a sheet or panel ends near the bottom of an iPhone's screen: the gap, corners that follow those of the screen, and room for the home indicator. Only measurements, as custom properties                                                                                                        |
| `stuck.js`      | `watchStuck({ host, sections, scroller, edge })`: `[data-stuck]` on the section whose sticky heading is held at the top. Returns a function that looks again                                                                                                                                         |
| `swipe.js`      | `setUpSwipe(host)`: lines that open to both sides, with buttons that pop up one after the other. The markup is at the top of the file. Returns `{ offset, isOpen, put, close }`                                                                                                                      |
| `sorting.js`    | `setUpSorting({ host, scroller, handle, keyOf, onSort, onEnd, enabled, landing, easing })`: drags the rows of a list as in iOS. The CSS that it needs is at the top of the file. Returns `{ isBusy }`                                                                                                |
| `press.js`      | `onPress(host, selector, action)`: a press that also counts when it comes right after another. Safari sends no click for that one                                                                                                                                                                    |
| `toast.js`      | `toast(text, button, action, time)` and `hideToast()`: a short message, styled by `.toast`                                                                                                                                                                                                           |
| `saving.js`     | `createSaver({ send, onTrouble, onSaved, keepAs })`: sends changes in order, and keeps failed ones. With `keepAs`, also after the page was closed                                                                                                                                                    |
| `theme.js`      | `setUpTheme(host, { key })`: Auto, Light or Dark with icons, and the new theme opens as a circle. Needs `theme.css`. A page can bring its own three radios, and its own place to keep the choice. Returns a function that renames them, for another language                                         |
| `search-key.js` | `setUpSearchKey(input)`: `/` goes to the search, also with a Hebrew keyboard                                                                                                                                                                                                                         |
| `side.js`       | `setUpSide({ side, toggle, scrim, narrow, move })`: a sidebar that stays as it was left, and a sheet on a narrow screen                                                                                                                                                                              |
| `panel.js`      | `setUpPanel(dialog, mayLeave, { longest })`: the ways to close a `<dialog>`, with its way out. `mayLeave` can ask first, and `longest` allows a slow one. Returns `close({ atOnce })`, which says whether it closed: not when the panel was opened again meanwhile                                   |
| `details.js`    | `openSoftly(host, { time, easing })`: every `<details>` in there opens and closes softly, also those drawn later. No CSS needed. Pressed halfway, it goes back. With the same `name`, one closes while the other opens; on a touch screen one above it closes in one step, so the page doesn't shake |
| `slide.css`     | The mark of a choice slides to the next one: `[data-slide]` on a switch, tabs or a menu. With `[data-slide='hover']` another one follows the mouse. Only CSS. How to use it is at the top of the file                                                                                                |
| `keyboard.js`   | `watchKeyboard(fields)`: tells the CSS which part of the page the on-screen keyboard leaves free                                                                                                                                                                                                     |

### In the Worker, in scripts and in Vite

| Module                | What it does                                                                                                                                                                                                                                  |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `worker/access.js`    | `accessToken(request, { team, audience })`: the second lock behind Cloudflare Access. What a valid token says, or `null`. The site decides who may do what                                                                                    |
| `scripts/d1.js`       | `openDatabase({ database, live })`: SQL on a D1 database from a script, through `cf`. Only `live: true` reaches the live one. Returns `{ sql, rows, inBatches }`                                                                              |
| `vite/touch-icon.js`  | `touchIcon()`: a plugin that puts the Home Screen icon inside the page, for a site behind a login                                                                                                                                             |
| `vite/start-again.js` | `startAgain(words)`: a plugin for the minute after a deploy, when the script or the styles can still be missing. The page says "One moment…" and tries again. A missing picture is no reason to. Needs `<!-- start-again -->` in the `<head>` |

## Using it

It isn't on npm. A project installs one version of it from GitHub:

```json
"site-kit": "github:royeyal/site-kit#v1.9.0"
```

```js
import { toast } from 'site-kit/toast.js';
```

```css
@import 'site-kit/theme.css';
```

While the new theme opens, `<html>` has `[data-theme-opening]`. Safari leaves out every `backdrop-filter` in that time, so make glass solid when there is text behind it:

```css
[data-theme-opening] .sheet {
  background: var(--page);
}
```

`sheet.css` gives five measurements. `--card-round` is for cards on the page: they look like the sheet, unless the site says something else. The comments in the file say what each is for:

```css
.sheet {
  bottom: var(--sheet-gap);
  padding-bottom: calc(1rem + var(--sheet-clear));
  border-radius: var(--sheet-round) var(--sheet-round) var(--sheet-corner)
    var(--sheet-corner);
}
```

**A toast goes into the topmost open panel, and away with it.** So with a button such as Undo, wait until the panel has closed: `await close()`, and then `toast()`.

**A bar that floats above the keyboard** stays there as long as there is a keyboard. Not as long as its field has the focus: a press on another button in the bar takes that away first, and the bar would drop from under the finger.

```css
[data-keyboard]:not(:has(dialog[open])) .toolbar {
  bottom: calc(100% - var(--seen-top) - var(--seen) + 0.625rem);
}
```

**Don't focus a field while its panel is still sliding in, on a phone.** Safari 27.3 then scrolls the page behind the panel, and not what is in it. Focus the title instead, and let the keyboard come when the field is pressed.

**The mark of `slide.css` only slides if the switch stays the same element.** A page that draws everything again puts the new switch at the old choice first, asks for its size, and then chooses.

What the CSS can use: `[data-closing]` on a `<details>` that is still open but on its way out. `[data-side]` on `<html>`, `open` or `closed`. `[data-leaving]` on a panel that is about to close, and `[data-arrived]` once it is in place. `[data-stuck]` on a section whose heading is held at the top. `[data-swiped]`, which is `start` or `end`, and `[data-full]` on a line, and `[data-in]` on its buttons. `.sorting` on a list, and `.lifted` and `.landing` on the row that moves. `[data-keyboard]`, `--seen` and `--seen-top` on `<html>`, for a page with an on-screen keyboard.

npm 12 refuses packages from GitHub, so the project needs this line in its `.npmrc`. `root` allows only the ones it asks for itself:

```ini
allow-git=root
```

## Changing it

1. Change the code here, then `npm test` and `npm run format`.
2. To try it in a project before there is a new version: `npm install --no-save ../site-kit` there. `npm ci` puts the real one back.
3. A new module: add it to the table above. Change the version under "Using it" too.
4. `npm version patch` (or `minor`, or `major` if a project has to change too), then `git push --follow-tags`.
5. In each project, first the lock file and then the package. In one step, npm 12 refuses the update:

   ```bash
   npm install --package-lock-only site-kit@github:royeyal/site-kit#v<version>
   npm ci
   ```
