import {readFile, writeFile} from 'node:fs/promises';
import {URL} from 'node:url';

import {renderPage} from './dist-server/server.js';

const page = new URL('./dist/index.html', import.meta.url);
const template = await readFile(page, 'utf8');
await writeFile(
  page,
  template.replace('<!--app-html-->', () => renderPage()),
);
