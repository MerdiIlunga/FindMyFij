import { Sequelize } from 'sequelize';
import { databaseUrl } from './config';
let instance: Sequelize | undefined;
export function getConnection(): Sequelize {
  instance ??= new Sequelize(databaseUrl(), {
    dialect: 'postgres', logging: false,
    // A static require keeps the driver in Next.js/Vercel server traces.
    dialectModule: require('pg'),
    dialectOptions: { ssl: { rejectUnauthorized: true } },
    pool: { max: 5, min: 0, idle: 10000 },
  });
  return instance;
}
