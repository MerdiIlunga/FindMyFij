const { spawnSync } = require('node:child_process');
const path = require('node:path');
const commands = {
  next: require.resolve('next/dist/bin/next'),
  tsx: path.join(path.dirname(require.resolve('tsx/package.json')), 'dist/cli.mjs'),
  tsc: require.resolve('typescript/bin/tsc'),
};
const [name, ...args] = process.argv.slice(2);
if (!commands[name]) { console.error('Commande de vérification inconnue.'); process.exit(2); }
const child = spawnSync(process.execPath, [commands[name], ...args], {
  stdio: 'inherit', env: { ...process.env, DATABASE_URL: '' },
});
process.exit(child.status ?? 1);
