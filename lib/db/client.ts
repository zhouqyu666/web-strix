import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export type DatabaseHealth = {
  ok: boolean;
  driver: 'sqlite';
  databasePath: string;
};

const databasePath = process.env.DATABASE_URL ?? '/data/web-strix/data/app.db';
let dbSingleton: DatabaseSync | null = null;

export function getDatabasePath(): string {
  return databasePath;
}

export function getDb(): DatabaseSync {
  if (dbSingleton) {
    return dbSingleton;
  }

  const parentDir = dirname(databasePath);
  if (!existsSync(parentDir)) {
    mkdirSync(parentDir, { recursive: true });
  }

  dbSingleton = new DatabaseSync(databasePath);
  dbSingleton.exec('PRAGMA foreign_keys = ON;');
  return dbSingleton;
}

export function checkDatabaseHealth(): DatabaseHealth {
  const parentDir = dirname(databasePath);

  return {
    ok: existsSync(parentDir),
    driver: 'sqlite',
    databasePath,
  };
}
