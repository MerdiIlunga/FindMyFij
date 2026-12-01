const version = '001_initial';

async function runMigration(sequelize, { sql, selectType, allowRecreate = false }) {
  return sequelize.transaction(async (transaction) => {
    // The transaction-scoped advisory lock serializes invocations on one target.
    await sequelize.query('select pg_advisory_xact_lock(117927955, 1)', { transaction });
    await sequelize.query(`create table if not exists public.fij_schema_migrations (
      version text primary key,
      applied_at timestamptz not null default now()
    )`, { transaction });
    await sequelize.query('alter table public.fij_schema_migrations enable row level security', { transaction });
    await sequelize.query('revoke all on public.fij_schema_migrations from public, anon, authenticated', { transaction });

    const applied = await sequelize.query(
      'select version from public.fij_schema_migrations where version = :version',
      { replacements: { version }, type: selectType, transaction },
    );
    if (applied.length) return { version, applied: false };

    const existing = await sequelize.query(`select name from unnest(array[
      to_regclass('public.zones'), to_regclass('public.fij'),
      to_regclass('public.media_assets'), to_regclass('public.gallery_items'),
      to_regclass('public.events'), to_regclass('public.event_images')
    ]) as name where name is not null`, { type: selectType, transaction });
    if (existing.length && !allowRecreate) {
      throw new Error('Des tables FIJ existent déjà. Sauvegardez-les, contrôlez la cible, puis relancez avec --allow-recreate.');
    }

    // PL/pgSQL contains semicolons: send the whole up step in one query.
    await sequelize.query(sql, { transaction });
    await sequelize.query(
      'insert into public.fij_schema_migrations (version) values (:version)',
      { replacements: { version }, transaction },
    );
    return { version, applied: true };
  });
}

module.exports = { runMigration };
