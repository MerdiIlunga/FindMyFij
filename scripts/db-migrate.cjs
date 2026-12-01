const fs = require('node:fs');
const path = require('node:path');
const { loadEnvConfig } = require('@next/env');
const { runMigration } = require('./migration-runner.cjs');

loadEnvConfig(process.cwd());
const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error('DATABASE_URL est requis pour la migration. Consultez .env.example.');
  process.exit(1);
}
if (!/^postgres(?:ql)?:\/\//i.test(url)) {
  console.error('DATABASE_URL doit être une chaîne de connexion PostgreSQL.');
  process.exit(1);
}

const { Sequelize, QueryTypes } = require('sequelize');
const { ca } = require('../src/lib/db/supabase-ca.json');
let sequelize;
try {
  const parsed = new URL(url);
  const host = parsed.hostname;
  const isSupabase = host.endsWith('.pooler.supabase.com') || /^db\.[^.]+\.supabase\.co$/.test(host);
  sequelize = new Sequelize({
    host,
    port: parsed.port ? Number(parsed.port) : 5432,
    database: decodeURIComponent(parsed.pathname.slice(1)),
    username: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    dialect: 'postgres', logging: false,
    dialectOptions: { ssl: { rejectUnauthorized: true, ...(isSupabase ? { ca } : {}) } },
  });
} catch {
  console.error('DATABASE_URL est invalide.');
  process.exit(1);
}
const sql = fs.readFileSync(path.join(__dirname, '../src/migrations/001_initial.sql'), 'utf8');

runMigration(sequelize, {
  sql,
  selectType: QueryTypes.SELECT,
  allowRecreate: process.argv.includes('--allow-recreate'),
}).then(({ version, applied }) => {
  console.log(`Migration ${version} ${applied ? 'appliquée' : 'déjà appliquée'}.`);
}).catch((error) => {
  console.error(error instanceof Error && error.message.includes('--allow-recreate')
    ? error.message
    : 'Migration interrompue. Vérifiez la cible, la sauvegarde, TLS et les droits.');
  process.exitCode = 1;
}).finally(() => sequelize.close());
