// A plugin for Vite. Puts the Home Screen icon inside the page itself. "Add to
// Home Screen" on an iPhone downloads the icon without the login cookie, so on a
// site behind a login it would get the login page, and iOS draws a letter instead.
// The file stays where it is too: the share sheet asks for it by name.
//
//   plugins: [touchIcon()]
//   <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** `file` is a PNG in the public folder. Keep it small: it is in every page. */
export function touchIcon(file = '/apple-touch-icon.png') {
  let folder;
  return {
    name: 'site-kit:touch-icon',
    configResolved(config) {
      folder = config.publicDir;
    },
    transformIndexHtml(html) {
      const link = `href="${file}"`;
      if (!html.includes(link))
        throw new Error(`The page has no <link> with ${link}`);
      const png = readFileSync(join(folder, file)).toString('base64');
      return html.replace(link, `href="data:image/png;base64,${png}"`);
    },
  };
}
