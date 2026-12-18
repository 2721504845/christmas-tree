'use strict';

const fs = require('fs');
const path = require('path');

const root = __dirname;
const read = (name) => fs.readFileSync(path.join(root, 'src', name), 'utf8');

let html = read('page.html');
const tree = read('tree.js').trimEnd();
const app = read('app.js').trimEnd();

// Function replacers keep any `$&`-style sequences in the source untouched.
html = html.replace('/*__TREE__*/', () => tree);
html = html.replace('/*__APP__*/', () => app);

const leftovers = ['/*__TREE__*/', '/*__APP__*/'].filter((marker) => html.includes(marker));
if (leftovers.length) {
  throw new Error('Unfilled placeholders: ' + leftovers.join(', '));
}

const out = path.join(root, 'index.html');
fs.writeFileSync(out, html, 'utf8');
console.log(
  'Built index.html (' + (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1) + ' KB) from page.html + tree.js + app.js'
);
