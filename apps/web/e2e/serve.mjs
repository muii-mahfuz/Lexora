// Runs the built API and web app behind local HTTPS, because the session cookie is Secure.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

const web = join(import.meta.dirname, '..');
const api = join(web, '../api');
const origin = 'https://localhost:3000';
const env = {
  ...process.env,
  API_PORT: '4000',
  LEXORA_TRUSTED_BROWSER_ORIGINS: origin,
  LEXORA_WEB_ORIGIN: origin,
  LEXORA_API_PROXY_TARGET: 'http://localhost:4000',
};

const keys = mkdtempSync(join(tmpdir(), 'lexora-e2e-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost',
  '-addext', 'subjectAltName=DNS:localhost', '-keyout', join(keys, 'key.pem'), '-out', join(keys, 'cert.pem')], { stdio: 'ignore' });

const children = [
  spawn('node', ['dist/main.js'], { cwd: api, env, stdio: ['ignore', 'ignore', 'inherit'] }),
  spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', '3001'], { cwd: web, env, stdio: ['ignore', 'ignore', 'inherit'] }),
];

const server = https.createServer({ key: readFileSync(join(keys, 'key.pem')), cert: readFileSync(join(keys, 'cert.pem')) }, (request, response) => {
  const upstream = http.request({ host: 'localhost', port: 3001, path: request.url, method: request.method, headers: request.headers }, (answer) => {
    response.writeHead(answer.statusCode ?? 502, answer.headers);
    answer.pipe(response);
  });
  upstream.on('error', () => { response.writeHead(502); response.end(); });
  request.pipe(upstream);
});
rmSync(keys, { recursive: true, force: true });
server.listen(3000);

function stop() {
  for (const child of children) child.kill();
  process.exit();
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
