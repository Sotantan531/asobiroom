// Node 24, tests only. Execute the shared Worker's SQL in a private in-memory
// SQLite database. No remote binding, migration or persistent test scores.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

export function memoryDb() {
  const sql = new DatabaseSync(':memory:')
  sql.exec('CREATE TABLE zero_events(id TEXT PRIMARY KEY, delta_json TEXT, created INTEGER)')
  for (const file of [
    'community-schema.sql',
    'identity-schema.sql',
    'sports-schema.sql',
    'dev-usage-schema.sql',
  ])
    sql.exec(readFileSync(new URL('../' + file, import.meta.url), 'utf8'))
  const DB = {
    prepare(text) {
      const stmt = sql.prepare(text)
      let args = []
      return {
        bind(...values) {
          args = values
          return this
        },
        first: () => stmt.get(...args) ?? null,
        all: () =>
          stmt.columns().length ? { results: stmt.all(...args) } : { results: [], meta: stmt.run(...args) },
        run: () => ({ success: true, meta: stmt.run(...args) }),
      }
    },
    batch(statements) {
      sql.exec('BEGIN IMMEDIATE')
      try {
        const result = statements.map((stmt) => stmt.all())
        sql.exec('COMMIT')
        return result
      } catch (error) {
        sql.exec('ROLLBACK')
        throw error
      }
    },
  }
  return { sql, DB }
}
