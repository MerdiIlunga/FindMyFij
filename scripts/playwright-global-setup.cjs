const http = require('node:http');

module.exports = async function setupPlaywrightDemo() {
  // La démonstration n'accède jamais à la base ni à l'authentification réelles.
  process.env.NEXT_PUBLIC_SUPABASE_URL = '';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = '';
  process.env.DATABASE_URL = '';
  process.env.FIJ_TEST_FIXTURE = '1';
  process.env.FIJ_PLAYWRIGHT = '1';

  const next = require('next');
  const app = next({ dev: true, dir: process.cwd() });
  await app.prepare();

  const server = http.createServer((request, response) => app.getRequestHandler()(request, response));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(Number(process.env.FIJ_TEST_PORT || '3101'), '127.0.0.1', resolve);
  });

  return async () => {
    server.closeAllConnections();
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (typeof app.close === 'function') await app.close();
  };
};
