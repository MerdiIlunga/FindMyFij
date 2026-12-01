import { Sequelize } from 'sequelize';
import { databaseUrl } from './config';
let instance: Sequelize | undefined;
export function getConnection(): Sequelize {
  instance ??= new Sequelize(databaseUrl(), {
    dialect: 'postgres', logging: false,
    dialectOptions: { ssl: { rejectUnauthorized: true } },
    pool: { max: 5, min: 0, idle: 10000 },
  });
  return instance;
}
