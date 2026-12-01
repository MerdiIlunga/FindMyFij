import { Sequelize } from 'sequelize';
import { databaseUrl } from './config';
import supabaseCa from './supabase-ca.json';

let instance: Sequelize | undefined;

export function connectionOptions(connectionString: string) {
  const url = new URL(connectionString);
  const host = url.hostname;
  const isSupabase = host.endsWith('.pooler.supabase.com') || /^db\.[^.]+\.supabase\.co$/.test(host);

  return {
    host,
    port: url.port ? Number(url.port) : 5432,
    database: decodeURIComponent(url.pathname.slice(1)),
    username: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    dialectOptions: {
      ssl: { rejectUnauthorized: true, ...(isSupabase ? { ca: supabaseCa.ca } : {}) },
    },
  };
}

export function getConnection(): Sequelize {
  instance ??= new Sequelize({
    ...connectionOptions(databaseUrl()),
    dialect: 'postgres', logging: false,
    // A static require keeps the driver in Next.js/Vercel server traces.
    dialectModule: require('pg'),
    pool: { max: 5, min: 0, idle: 10000 },
  });
  return instance;
}
