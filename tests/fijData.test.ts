import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ConnectionError } from 'sequelize';
import { databaseMode, databaseUrl } from '../src/lib/db/config';
import { connectionOptions, getConnection } from '../src/lib/db/connection';
import { getModels } from '../src/lib/db/models/associations';
import { createFijWithModel, editFij, findFij, insertFij, insertManyFij, listFij, listZones, removeFij } from '../src/app/api/fij/fij-queries';
import { GET } from '../src/app/api/fij/route';
import { GET as GET_BY_ID } from '../src/app/api/fij/[id]/route';
import type { FijCreateInput, FijInput } from '../src/types/fij';
import { fijCreateSchema } from '../src/lib/validation/fij';

const original = process.env.DATABASE_URL;
const input: FijInput = {
  name: 'FIJ Test', category: 'Jeunes', address: '1 rue Test', city: 'Gatineau',
  province: 'QC', country: 'Canada', postalCode: 'J8X 1A1', status: 'open',
  latitude: 45.4, longitude: -75.7,
};
const createInput: FijCreateInput = { ...input, zoneId: '10000000-0000-4000-8000-000000000001' };
const row = {
  id: '20000000-0000-4000-8000-000000000001', ...input,
  postal_code: input.postalCode, phone: null, unit_number: null, status_note: null,
  created_at: new Date('2026-01-01T00:00:00Z'), updated_at: new Date('2026-01-01T00:00:00Z'),
};
const instance = { get: () => row };
function setNodeEnv(value: string | undefined) {
  if (value === undefined) Reflect.deleteProperty(process.env, 'NODE_ENV');
  else Object.assign(process.env, { NODE_ENV: value });
}

test('absence et espaces dans DATABASE_URL sélectionnent les FIJ simulées triées', async () => {
  try {
    process.env.DATABASE_URL = '  ';
    assert.equal(databaseMode(), 'mock');
    const fij = await listFij();
    assert.equal(fij.length, 25);
    assert.deepEqual(fij.map(item => item.name), [...fij.map(item => item.name)].sort((a, b) => a.localeCompare(b, 'fr')));
    const response = await GET();
    assert.equal(response.status, 200);
    assert.equal((await response.json()).length, 25);
  } finally { process.env.DATABASE_URL = original; }
});

test('route de détail simulée renvoie une FIJ puis 404 pour un identifiant inconnu', async () => {
  try {
    process.env.DATABASE_URL = '';
    const first = (await listFij())[0]!;
    const found = await GET_BY_ID(new Request('http://localhost/api/fij/' + first.id), { params: { id: first.id } });
    assert.equal(found.status, 200);
    assert.equal((await found.json()).id, first.id);
    const missing = await GET_BY_ID(new Request('http://localhost/api/fij/missing'), { params: { id: 'missing' } });
    assert.equal(missing.status, 404);
  } finally { process.env.DATABASE_URL = original; }
});

test('URL renseignée mais invalide ne bascule pas en données simulées', () => {
  try {
    process.env.DATABASE_URL = 'invalid';
    assert.equal(databaseMode(), 'postgres');
    assert.throws(() => databaseUrl(), /Configuration PostgreSQL invalide/);
  } finally { process.env.DATABASE_URL = original; }
});

test('URL renseignée sélectionne Sequelize sans socket et transmet le tri', async () => {
  try {
    process.env.DATABASE_URL = 'postgresql://unused:unused@invalid.invalid:5432/unused';
    assert.equal(databaseMode(), 'postgres');
    const model = getModels().Fij;
    const previous = model.findAll;
    let options: unknown;
    model.findAll = (async (value: unknown) => { options = value; return [instance]; }) as typeof model.findAll;
    try {
      const fij = await listFij();
      assert.deepEqual((options as { order: unknown }).order, [['name', 'ASC']]);
      assert.ok((options as { attributes: string[] }).attributes.includes('postal_code'));
      assert.equal(fij[0]?.postalCode, input.postalCode);
      assert.equal(fij[0]?.createdAt, '2026-01-01T00:00:00.000Z');
    } finally { model.findAll = previous; }
  } finally { process.env.DATABASE_URL = original; }
});

test('Sequelize reçoit explicitement le pilote pg sans ouvrir de connexion', () => {
  assert.equal(getConnection().config.dialectModule, require('pg'));
});

test('le pooler Supabase utilise son autorité de certification et décode le mot de passe', () => {
  const options = connectionOptions('postgresql://postgres.ref:a%40%40b@aws-0-ca-central-1.pooler.supabase.com:5432/postgres?sslmode=require');
  assert.equal(options.password, 'a@@b');
  assert.equal(options.dialectOptions.ssl.rejectUnauthorized, true);
  assert.match(options.dialectOptions.ssl.ca ?? '', /BEGIN CERTIFICATE/);
  assert.equal('ca' in connectionOptions('postgresql://user:pass@other.example/db').dialectOptions.ssl, false);
});

test('connexion PostgreSQL refusée en développement local : lectures simulées et écritures bloquées', async () => {
  const model = getModels().Fij;
  const previous = model.findAll;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalVercel = process.env.VERCEL;
  let attempts = 0;
  try {
    setNodeEnv('development');
    delete process.env.VERCEL;
    process.env.DATABASE_URL = 'postgresql://unused:unused@local-fallback.invalid:5432/unused';
    model.findAll = (async () => {
      attempts++;
      throw new ConnectionError(new Error('self-signed certificate in certificate chain'));
    }) as typeof model.findAll;

    const response = await GET();
    assert.equal(response.status, 200);
    assert.equal((await response.json()).length, 25);
    const fij = await listFij();
    assert.equal(fij.length, 25);
    assert.equal(attempts, 1);
    assert.equal((await findFij(fij[0]!.id))?.id, fij[0]!.id);
    await assert.rejects(insertFij(createInput), /mode simulé/);
  } finally {
    model.findAll = previous;
    process.env.DATABASE_URL = original;
    setNodeEnv(originalNodeEnv);
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
  }
});

test('sur Vercel, une erreur de connexion ne bascule pas vers les données simulées', async () => {
  const model = getModels().Fij;
  const previous = model.findAll;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalVercel = process.env.VERCEL;
  try {
    setNodeEnv('production');
    process.env.VERCEL = '1';
    process.env.DATABASE_URL = 'postgresql://unused:unused@local-fallback.invalid:5432/unused';
    model.findAll = (async () => {
      throw new ConnectionError(new Error('self-signed certificate in certificate chain'));
    }) as typeof model.findAll;
    await assert.rejects(listFij(), /self-signed certificate/);
    assert.equal((await GET()).status, 503);
  } finally {
    model.findAll = previous;
    process.env.DATABASE_URL = original;
    setNodeEnv(originalNodeEnv);
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
  }
});

test('une erreur SQL locale reste visible', async () => {
  const model = getModels().Fij;
  const previous = model.findAll;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalVercel = process.env.VERCEL;
  try {
    setNodeEnv('development');
    delete process.env.VERCEL;
    process.env.DATABASE_URL = 'postgresql://unused:unused@local-query-error.invalid:5432/unused';
    model.findAll = (async () => { throw new Error('relation public.fij does not exist'); }) as typeof model.findAll;
    await assert.rejects(listFij(), /relation public.fij does not exist/);
  } finally {
    model.findAll = previous;
    process.env.DATABASE_URL = original;
    setNodeEnv(originalNodeEnv);
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
  }
});

test('création FIJ exige une zone et transmet son identifiant à Sequelize simulé', async () => {
  let values: Record<string, unknown> | undefined;
  const model = { create: async (next: Record<string, unknown>) => { values = next; return instance; } };
  assert.equal(fijCreateSchema.safeParse(input).success, false);
  assert.equal(fijCreateSchema.safeParse(createInput).success, true);
  await createFijWithModel(model as never, createInput);
  assert.equal(values?.postal_code, input.postalCode);
  assert.equal(values?.latitude, input.latitude);
  assert.equal(values?.longitude, input.longitude);
  assert.equal(values?.zone_id, createInput.zoneId);
});

test('le vrai modèle Sequelize valide la création avec les dates par défaut', async () => {
  const model = getModels().Fij;
  const instance = model.build({
    zone_id: createInput.zoneId,
    name: createInput.name,
    category: createInput.category,
    address: createInput.address,
    city: createInput.city,
    province: createInput.province,
    country: createInput.country,
    postal_code: createInput.postalCode,
    status: createInput.status,
    latitude: createInput.latitude,
    longitude: createInput.longitude,
  });
  await instance.validate();
  assert.ok(instance.get('created_at') instanceof Date);
  assert.ok(instance.get('updated_at') instanceof Date);
});

test('liste les zones existantes avec leur identifiant et leur nom', async () => {
  const model = getModels().Zone;
  const previous = model.findAll;
  let options: unknown;
  try {
    model.findAll = (async (query: unknown) => {
      options = query;
      return [{ get: () => ({ id: createInput.zoneId, name: 'Gatineau', slug: 'gatineau' }) }];
    }) as typeof model.findAll;
    assert.deepEqual(await listZones(), [{ id: createInput.zoneId, name: 'Gatineau' }]);
    assert.deepEqual((options as { attributes: string[] }).attributes, ['id', 'name']);
    assert.deepEqual((options as { order: string[][] }).order, [['position', 'ASC'], ['name', 'ASC']]);
  } finally { model.findAll = previous; }
});

test('lecture, modification, import et suppression utilisent les méthodes Sequelize simulées', async () => {
  const model = getModels().Fij;
  const previous = { findByPk: model.findByPk, bulkCreate: model.bulkCreate, destroy: model.destroy };
  let selectedId: unknown;
  let selectedOptions: unknown;
  let updated: Record<string, unknown> = {};
  let batch: Record<string, unknown>[] = [];
  let deleted: unknown;
  const mutableRow = {
    get: () => ({ ...row, ...updated }),
    update: async (values: Record<string, unknown>) => { updated = values; },
  };
  try {
    process.env.DATABASE_URL = 'postgresql://unused:unused@invalid.invalid:5432/unused';
    model.findByPk = (async (id: unknown, options: unknown) => {
      selectedId = id; selectedOptions = options; return mutableRow;
    }) as typeof model.findByPk;
    model.bulkCreate = (async (values: Record<string, unknown>[]) => {
      batch = values; return [instance];
    }) as never;
    model.destroy = (async (options: unknown) => { deleted = options; return 1; }) as typeof model.destroy;

    assert.equal((await findFij(row.id))?.id, row.id);
    assert.equal(selectedId, row.id);
    assert.ok((selectedOptions as { attributes: string[] }).attributes.includes('postal_code'));
    assert.equal((await editFij(row.id, { postalCode: 'J8X 2B2' })).postalCode, 'J8X 2B2');
    assert.deepEqual(updated, { postal_code: 'J8X 2B2' });
    assert.equal((await insertManyFij([input])).length, 1);
    assert.equal(batch[0]?.postal_code, input.postalCode);
    await removeFij(row.id);
    assert.deepEqual(deleted, { where: { id: row.id } });
  } finally {
    model.findByPk = previous.findByPk;
    model.bulkCreate = previous.bulkCreate;
    model.destroy = previous.destroy;
    process.env.DATABASE_URL = original;
  }
});

test('migration initiale conserve les six tables et les valeurs de départ', () => {
  const sql = readFileSync(path.join(process.cwd(), 'src/migrations/001_initial.sql'), 'utf8');
  assert.equal((sql.match(/create table public\./g) ?? []).length, 6);
  assert.equal((sql.match(/drop table if exists public\./g) ?? []).length, 6);
  assert.equal((sql.match(/'10000000-0000-4000-8000-00000000000[1-5]'/g) ?? []).length, 13);
  assert.equal((sql.match(/'20000000-0000-4000-8000-00000000000[1-8]'/g) ?? []).length, 8);
  assert.equal((sql.match(/\(\d, '[^']+\.jpg', '[^']+'\)/g) ?? []).length, 8);
  assert.doesNotMatch(sql, /^\s*(begin|commit);/im);
  assert.doesNotMatch(sql, /drop table[^;]*cascade/i);
  assert.match(sql, /bigint generated always as identity/i);
  assert.match(sql, /primary key \(event_id, media_id\)/i);
  assert.match(sql, /revoke all on public\.zones, public\.fij, public\.media_assets,\s+public\.gallery_items, public\.events, public\.event_images\s+from public, anon, authenticated;/i);
  assert.ok(sql.indexOf('revoke all on public.zones') < sql.indexOf('grant select on public.zones'));
});
