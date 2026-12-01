import assert from 'node:assert/strict';
import { test } from 'node:test';

const { runMigration } = require('../scripts/migration-runner.cjs') as {
  runMigration: (db: unknown, options: { sql: string; selectType: string; allowRecreate?: boolean }) => Promise<{ version: string; applied: boolean }>;
};

function fakeDatabase(existingTables: string[] = []) {
  const statements: string[] = [];
  let applied = false;
  const transaction = {};
  const db = {
    transaction: (work: (tx: object) => Promise<unknown>) => work(transaction),
    query: async (sql: string, options: { transaction: object }) => {
      assert.equal(options.transaction, transaction);
      statements.push(sql);
      if (sql.startsWith('select version')) return applied ? [{ version: '001_initial' }] : [];
      if (sql.startsWith('select name from unnest')) return existingTables.map(name => ({ name }));
      if (sql.startsWith('insert into public.fij_schema_migrations')) applied = true;
      return [];
    },
  };
  return { db, statements };
}

test('migration simulée applique up et journalise sa version une seule fois', async () => {
  const { db, statements } = fakeDatabase();
  const result = await runMigration(db, { sql: 'up sql', selectType: 'SELECT' });
  assert.deepEqual(result, { version: '001_initial', applied: true });
  assert.ok(statements[0]?.includes('pg_advisory_xact_lock'));
  assert.ok(statements.indexOf('up sql') < statements.findIndex(sql => sql.startsWith('insert into public.fij_schema_migrations')));
  const second = await runMigration(db, { sql: 'up sql', selectType: 'SELECT' });
  assert.deepEqual(second, { version: '001_initial', applied: false });
  assert.equal(statements.filter(sql => sql === 'up sql').length, 1);
});

test('migration simulée bloque toute recréation sans accord explicite', async () => {
  const { db, statements } = fakeDatabase(['public.fij']);
  await assert.rejects(runMigration(db, { sql: 'up sql', selectType: 'SELECT' }), /--allow-recreate/);
  assert.ok(!statements.includes('up sql'));
  assert.ok(!statements.some(sql => sql.startsWith('insert into public.fij_schema_migrations')));
  const accepted = await runMigration(db, { sql: 'up sql', selectType: 'SELECT', allowRecreate: true });
  assert.equal(accepted.applied, true);
});
