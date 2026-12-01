import { DataTypes, type Sequelize } from 'sequelize';
export function defineEventImage(s: Sequelize) {
  return s.define('EventImage', {
    event_id: { type: DataTypes.UUID, primaryKey: true },
    media_id: { type: DataTypes.UUID, primaryKey: true },
    position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  }, { tableName: 'event_images', schema: 'public', timestamps: false });
}
