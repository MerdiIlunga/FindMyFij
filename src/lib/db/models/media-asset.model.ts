import { DataTypes, type Sequelize } from 'sequelize';
export function defineMediaAsset(s: Sequelize) {
  return s.define('MediaAsset', {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    bucket_name: { type: DataTypes.TEXT, allowNull: false, defaultValue: 'media' },
    storage_path: { type: DataTypes.TEXT, allowNull: false, unique: true },
    original_name: { type: DataTypes.TEXT, allowNull: true },
    mime_type: { type: DataTypes.TEXT, allowNull: true },
    size_bytes: { type: DataTypes.BIGINT, allowNull: true },
    width: { type: DataTypes.INTEGER, allowNull: true },
    height: { type: DataTypes.INTEGER, allowNull: true },
    alt: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    category: { type: DataTypes.TEXT, allowNull: false, defaultValue: 'other' },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  }, { tableName: 'media_assets', schema: 'public', timestamps: false });
}
