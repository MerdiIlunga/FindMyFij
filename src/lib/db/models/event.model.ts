import { DataTypes, type Sequelize } from 'sequelize';
export function defineEvent(s: Sequelize) {
  return s.define('Event', {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    titre: { type: DataTypes.TEXT, allowNull: false },
    slug: { type: DataTypes.TEXT, allowNull: false, unique: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    starts_at: { type: DataTypes.DATE, allowNull: true },
    ends_at: { type: DataTypes.DATE, allowNull: true },
    location: { type: DataTypes.TEXT, allowNull: true },
    cover_media_id: { type: DataTypes.UUID, allowNull: true },
    is_published: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  }, { tableName: 'events', schema: 'public', timestamps: false });
}
