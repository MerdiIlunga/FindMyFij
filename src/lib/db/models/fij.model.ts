import { DataTypes, type Sequelize } from 'sequelize';
export function defineFij(s: Sequelize) {
  return s.define('Fij', {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    zone_id: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    category: { type: DataTypes.TEXT, allowNull: false },
    address: { type: DataTypes.TEXT, allowNull: false },
    address_reference: { type: DataTypes.TEXT, allowNull: true },
    city: { type: DataTypes.TEXT, allowNull: false },
    province: { type: DataTypes.TEXT, allowNull: false },
    country: { type: DataTypes.TEXT, allowNull: false, defaultValue: 'Canada' },
    postal_code: { type: DataTypes.TEXT, allowNull: false },
    day_of_meeting: { type: DataTypes.TEXT, allowNull: false, defaultValue: 'Mardi' },
    time_of_meeting: { type: DataTypes.TIME, allowNull: false, defaultValue: '19:30:00' },
    phone: { type: DataTypes.TEXT, allowNull: true },
    unit_number: { type: DataTypes.TEXT, allowNull: true },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: 'open' },
    status_note: { type: DataTypes.TEXT, allowNull: true },
    src: { type: DataTypes.TEXT, allowNull: true },
    latitude: { type: DataTypes.DOUBLE, allowNull: false },
    longitude: { type: DataTypes.DOUBLE, allowNull: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  }, { tableName: 'fij', schema: 'public', timestamps: false });
}
