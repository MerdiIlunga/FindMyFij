import { databaseMode } from '@/lib/db/config';
import { getModels } from '@/lib/db/models/associations';
import { MOCK_FIJ } from '@/data/mockFij';
import type { Fij, FijCreateInput, FijInput, FijUpdateInput, ZoneOption } from '@/types/fij';
import { ConnectionError, type Model, type ModelStatic } from 'sequelize';

let failedLocalUrl: string | undefined;

function isLocalDevelopment(): boolean {
  return process.env.NODE_ENV === 'development' && !process.env.VERCEL;
}

function usingMockData(): boolean {
  return databaseMode() === 'mock' || (
    isLocalDevelopment() && failedLocalUrl !== undefined && failedLocalUrl === process.env.DATABASE_URL?.trim()
  );
}

function activateLocalFallback(error: unknown): boolean {
  if (!isLocalDevelopment() || !(error instanceof ConnectionError)) return false;
  failedLocalUrl = process.env.DATABASE_URL?.trim();
  return true;
}

function mockFijList(): Fij[] {
  return [...MOCK_FIJ].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

type FijRow = {
  id: string; name: string; category: Fij['category']; address: string;
  city: string; province: string; country: string; postal_code: string;
  phone: string | null; unit_number: string | null; status: Fij['status'];
  status_note: string | null; latitude: number; longitude: number;
  created_at: Date | string; updated_at: Date | string;
};
const publicAttributes = [
  'id', 'name', 'category', 'address', 'city', 'province', 'country',
  'postal_code', 'phone', 'unit_number', 'status', 'status_note',
  'latitude', 'longitude', 'created_at', 'updated_at',
];

function rowToFij(model: Model): Fij {
  const row = model.get({ plain: true }) as FijRow;
  return {
    id: row.id, name: row.name, category: row.category, address: row.address,
    city: row.city, province: row.province, country: row.country,
    postalCode: row.postal_code, phone: row.phone ?? undefined,
    unitNumber: row.unit_number ?? undefined, status: row.status,
    statusNote: row.status_note ?? undefined,
    latitude: row.latitude, longitude: row.longitude,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function toColumns(input: FijUpdateInput) {
  const values: Record<string, unknown> = {};
  const direct = ['name', 'category', 'address', 'city', 'province', 'country', 'status', 'latitude', 'longitude'] as const;
  for (const key of direct) if (input[key] !== undefined) values[key] = input[key];
  if (input.postalCode !== undefined) values.postal_code = input.postalCode;
  if (input.phone !== undefined) values.phone = input.phone || null;
  if (input.unitNumber !== undefined) values.unit_number = input.unitNumber || null;
  if (input.statusNote !== undefined) values.status_note = input.statusNote || null;
  return values;
}

function writableModel(): ModelStatic<Model> {
  if (usingMockData()) throw new Error('Écriture indisponible en mode simulé.');
  return getModels().Fij;
}

export async function listFij(): Promise<Fij[]> {
  if (usingMockData()) return mockFijList();
  try {
    const rows = await getModels().Fij.findAll({ attributes: publicAttributes, order: [['name', 'ASC']] });
    return rows.map(rowToFij);
  } catch (error) {
    if (activateLocalFallback(error)) return mockFijList();
    throw error;
  }
}

export async function findFij(id: string): Promise<Fij | null> {
  if (usingMockData()) return MOCK_FIJ.find((row) => row.id === id) ?? null;
  try {
    const row = await getModels().Fij.findByPk(id, { attributes: publicAttributes });
    return row ? rowToFij(row) : null;
  } catch (error) {
    if (activateLocalFallback(error)) return MOCK_FIJ.find((row) => row.id === id) ?? null;
    throw error;
  }
}

export async function listZones(): Promise<ZoneOption[]> {
  const rows = await getModels().Zone.findAll({ attributes: ['id', 'name'], order: [['position', 'ASC'], ['name', 'ASC']] });
  return rows.map(row => {
    const zone = row.get({ plain: true }) as ZoneOption;
    return { id: zone.id, name: zone.name };
  });
}

export async function createFijWithModel(model: ModelStatic<Model>, input: FijCreateInput): Promise<Fij> {
  const row = await model.create({ ...toColumns(input), zone_id: input.zoneId });
  return rowToFij(row);
}
export async function insertFij(input: FijCreateInput): Promise<Fij> {
  return createFijWithModel(writableModel(), input);
}
export async function insertManyFij(inputs: FijInput[]): Promise<Fij[]> {
  if (inputs.length === 0) return [];
  const rows = await writableModel().bulkCreate(inputs.map(toColumns));
  return rows.map(rowToFij);
}
export async function editFij(id: string, input: FijUpdateInput): Promise<Fij> {
  const row = await writableModel().findByPk(id);
  if (!row) throw new Error('FIJ introuvable.');
  await row.update(toColumns(input));
  return rowToFij(row);
}
export async function removeFij(id: string): Promise<void> {
  await writableModel().destroy({ where: { id } });
}
