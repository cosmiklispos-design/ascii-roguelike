// Tiny static server for local play: node serve.ts [port], then open the URL.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), 'game');
const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
createServer((req, res) => {
  const path = normalize(join(root, (req.url || '/').split('?')[0]));
  const file = path === root || !existsSync(path) || statSync(path).isDirectory()
    ? join(root, 'index.html') : path;
  const ext = file.slice(file.lastIndexOf('.'));
  res.writeHead(200, { 'content-type': types[ext] || 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(Number(process.argv[2] || 8123), () =>
  console.log('When the Mountain Calls at http://localhost:' + (process.argv[2] || 8123)));
