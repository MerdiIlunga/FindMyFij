import { DataTypes, type Sequelize } from 'sequelize';
export function defineGalleryItem(s: Sequelize) {
  return s.define('GalleryItem', {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    media_id: { type: DataTypes.UUID, allowNull: false, unique: true },
    titre: { type: DataTypes.TEXT, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    is_published: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  }, { tableName: 'gallery_items', schema: 'public', timestamps: false });
}
