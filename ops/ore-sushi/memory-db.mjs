// Loopback and tests only. Model the transaction boundary of a D1 batch
// so a failed later statement also rolls back prior scores and triggers.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

export const schema = readFileSync(new URL('schema.sql', import.meta.url), 'utf8')
export function memoryDb() {
  const sql = new DatabaseSync(':memory:')
  sql.exec(schema)
  const DB = {
    prepare(query) {
      const stmt = sql.prepare(query)
      return {
        bind: (...args) => ({
          first: () => stmt.get(...args),
          all: () => ({ results: stmt.all(...args) }),
          run: () => ({ meta: stmt.run(...args) }),
        }),
      }
    },
    async batch(commands) {
      sql.exec('BEGIN IMMEDIATE')
      try {
        const out = commands.map((q) => q.all())
        sql.exec('COMMIT')
        return out
      } catch (error) {
        sql.exec('ROLLBACK')
        throw error
      }
    },
  }
  return { sql, DB }
}
