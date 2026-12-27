# site-kit

Small browser modules shared by my own sites. Behavior only: every site has its own look and brings its own CSS. Plain JavaScript, no dependencies.

| Module      | What it does                                                                               |
| ----------- | ------------------------------------------------------------------------------------------ |
| `sheet.js`  | `setUpSheet(element, { enabled, onClose })`: swipe a bottom sheet down to close it         |
| `toast.js`  | `toast(text, button, action, time)` and `hideToast()`: a short message, styled by `.toast` |
| `saving.js` | `createSaver({ send, onTrouble, onSaved })`: sends changes in order, and keeps failed ones |

## Using it

It isn't on npm. A project installs one version of it from GitHub:

```json
"site-kit": "github:royeyal/site-kit#v1.0.0"
```

```js
import { toast } from 'site-kit/toast.js';
```

npm 12 refuses packages from GitHub, so the project needs this line in its `.npmrc`. `root` allows only the ones it asks for itself:

```ini
allow-git=root
```

## Changing it

1. Change the code here, then `npm test` and `npm run format`.
2. To try it in a project before there is a new version: `npm install --no-save ../site-kit` there. `npm ci` puts the real one back.
3. `npm version patch` (or `minor`, or `major` if a project has to change too), then `git push --follow-tags`.
4. In each project: `npm install github:royeyal/site-kit#v<version>`.
