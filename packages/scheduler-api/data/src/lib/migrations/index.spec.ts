import { readdirSync } from 'node:fs';
import { migrations } from './index';

// TypeORM reads a migration's timestamp from the last digits of its name. The
// API is bundled, which can rename classes (minifying, or `$1` on a clash), so
// every migration must set its `name` explicitly instead of relying on the class.
const TIMESTAMP_LENGTH = 13;
const TIMESTAMP_SUFFIX = new RegExp(`\\d{${TIMESTAMP_LENGTH}}$`);
const MIGRATION_FILE = new RegExp(`^\\d{${TIMESTAMP_LENGTH}}-.+\\.ts$`);
const SPEC_FILE = /\.spec\.ts$/;

function setup() {
  const instances = migrations.map((Migration) => new Migration());
  const names = instances.map((migration) => migration.name);
  const timestamps = names.map((name) =>
    Number(name?.slice(-TIMESTAMP_LENGTH)),
  );
  const migrationFiles = readdirSync(import.meta.dirname).filter(
    (file) => MIGRATION_FILE.test(file) && !SPEC_FILE.test(file),
  );

  return { instances, names, timestamps, migrationFiles };
}

describe('migrations', () => {
  it('sets an explicit name on every migration', () => {
    const { names } = setup();

    expect(names.every((name) => typeof name === 'string')).toBe(true);
  });

  it('ends every migration name with its timestamp', () => {
    const { names } = setup();

    expect(names.every((name) => name && TIMESTAMP_SUFFIX.test(name))).toBe(
      true,
    );
  });

  it('names every migration after its class', () => {
    const { instances } = setup();

    expect(instances.map((migration) => migration.name)).toEqual(
      instances.map((migration) => migration.constructor.name),
    );
  });

  it('uses a unique name for every migration', () => {
    const { names } = setup();

    expect(new Set(names).size).toBe(names.length);
  });

  it('lists migrations from oldest to newest', () => {
    const { timestamps } = setup();

    expect(timestamps).toEqual([...timestamps].sort((a, b) => a - b));
  });

  it('registers every migration file', () => {
    const { migrationFiles } = setup();

    expect(migrations).toHaveLength(migrationFiles.length);
  });
});
