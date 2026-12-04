// Tiny static server for local play-testing: serves game/ at http://localhost:8080.
// Node 22, standard library only. Run: node serve.ts
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, 'game');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

const server = createServer((req, res) => {
  const rawPath = (req.url ?? '/').split('?')[0];
  const path = rawPath === '/' ? '/index.html' : rawPath;
  const file = join(root, path);
  let st;
  try { st = statSync(file); } catch { st = null; }
  if (!st || !st.isFile() || !file.startsWith(root)) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});

server.listen(8080, () => console.log('STARWARD SURVEY at http://localhost:8080'));
