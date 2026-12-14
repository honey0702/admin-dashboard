/**
 * Builds the shop into one self-contained client-preview.html that opens straight
 * from disk: scripts, styles and fonts are all inlined, with no server needed.
 * Run: npm run preview:client
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const root = fileURLToPath(new URL('..', import.meta.url));

const result = await build({
  root,
  // Not vite.config.js: its two-page input would pull the admin into the preview.
  configFile: false,
  plugins: [react(), tailwindcss()],
  mode: 'client-preview',
  logLevel: 'warn',
  publicDir: false,
  build: {
    write: false,
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: () => true,
    chunkSizeWarningLimit: 4000,
    rolldownOptions: { input: 'index.html', output: { codeSplitting: false } },
  },
});

const output = [result].flat().flatMap((r) => r.output);
const js = output.filter((f) => f.type === 'chunk');
const css = output.find((f) => f.fileName.endsWith('.css'));
if (js.length !== 1 || !css) throw new Error(`Expected one script and one stylesheet, got ${output.map((f) => f.fileName).join(', ')}`);

const favicon = (await readFile(new URL('../public/shop-icon.svg', import.meta.url))).toString('base64');
const source = String(output.find((f) => f.fileName === 'index.html').source);
// Escape sequences that would end the inline tag early.
const script = js[0].code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const style = String(css.source).replace(/<\/style/gi, '<\\/style');

// Replacements are functions so "$" in the bundle is taken literally.
const html = source
  .replace(/\s*<script type="module"[^>]*><\/script>/, '')
  .replace(/\s*<link rel="stylesheet"[^>]*>/, () => `\n    <style>${style}</style>`)
  .replace('href="/shop-icon.svg"', () => `href="data:image/svg+xml;base64,${favicon}"`)
  .replace('</body>', () => `  <noscript>Please enable JavaScript to view this preview.</noscript>\n    <script type="module">${script}</script>\n  </body>`);

await writeFile(new URL('../client-preview.html', import.meta.url), html);
console.log(`client-preview.html written (${(html.length / 1024).toFixed(0)} KB)`);
