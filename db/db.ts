import '@std/dotenv/load'
import { assert } from 'std/assert/assert.ts'
import { Pool } from 'pg'
import Cursor from 'pg-cursor'
import { Kysely, PostgresAdapter, PostgresDriver, PostgresIntrospector, PostgresQueryCompiler } from 'kysely'
import type { DB } from '../db.d.ts'
import { debugReplaceAll } from './helpers.ts'
import { monkeyPatchConsole } from '../util/monkey-patch-console.ts'
import { NO_EXTERNAL_CONNECT } from '../util/env.ts'
import { logToFileIfOnServer } from '../util/logToFileIfOnServer.ts'

monkeyPatchConsole()

let DATABASE_URL = Deno.env.get('DATABASE_URL') || ''

if (!NO_EXTERNAL_CONNECT) assert(DATABASE_URL)

// Connect with vha_test database instead of vha_dev when running tests
if (Deno.env.get('IS_TEST')) {
  assert(
    DATABASE_URL.includes('vha_dev') || DATABASE_URL.includes('vha_test'),
    'DATABASE_URL must include vha_dev or vha_test',
  )
  DATABASE_URL = DATABASE_URL.replace('vha_dev', 'vha_test')
}

if (
  DATABASE_URL && !DATABASE_URL.includes('localhost') &&
  !DATABASE_URL.includes('sslmode') && !Deno.env.get('NO_DATABASE_SSL')
) {
  DATABASE_URL += '?sslmode=require'
}

export function parseConnectionString(
  connectionString: string,
) {
  const regex = /^postgres:\/\/(?:(.*?)(?::(.*?))?@)?(.*):(\d+)\/(\w*)?(\?sslmode=require)?$/
  const match = connectionString.match(regex)

  assert(match, 'Invalid postgres connection string format.')

  return {
    user: match[1],
    password: match[2],
    host: match[3],
    port: parseInt(match[4], 10),
    database: match[5],
    ssl: match[6] ? { require: true, rejectUnauthorized: false } : undefined,
  }
}

export const uri = DATABASE_URL

export const opts = uri ? parseConnectionString(uri) : null

const LOG_ALL_QUERIES = Deno.env.has('LOG_ALL_QUERIES')
const LOG_POOL_EVENTS = Deno.env.has('LOG_POOL_EVENTS')
const SLOW_QUERY_THRESHOLD_MS = parseInt(Deno.env.get('SLOW_QUERY_THRESHOLD_MS')!, 10) || 2000

// Create pool separately so we can attach event listeners
const pool = NO_EXTERNAL_CONNECT ? null : new Pool({
  ...opts,
  options: '-c jit=off',
})

// Add connection pool logging
if (pool && LOG_POOL_EVENTS) {
  pool.on('connect', () => {
    console.log(`[POOL] Client connected (total: ${pool.totalCount}, idle: ${pool.idleCount}, waiting: ${pool.waitingCount})`)
  })

  pool.on('acquire', () => {
    console.log(`[POOL] Client acquired (total: ${pool.totalCount}, idle: ${pool.idleCount}, waiting: ${pool.waitingCount})`)
  })

  pool.on('remove', () => {
    console.log(`[POOL] Client removed (total: ${pool.totalCount}, idle: ${pool.idleCount}, waiting: ${pool.waitingCount})`)
  })

  pool.on('error', (err) => {
    console.error('[POOL] Unexpected error on idle client:', err)
  })
}

const db = (NO_EXTERNAL_CONNECT ? undefined : new Kysely<DB>({
  dialect: {
    createAdapter() {
      return new PostgresAdapter()
    },
    createDriver() {
      return new PostgresDriver({
        pool: pool!,
        cursor: Cursor,
      })
    },
    createIntrospector(db: Kysely<unknown>) {
      return new PostgresIntrospector(db)
    },
    createQueryCompiler() {
      return new PostgresQueryCompiler()
    },
  },
  log(event) {
    if (event.level !== 'error') {
      if (LOG_ALL_QUERIES && event.query) {
        console.log(debugReplaceAll(
          event.query.sql,
          event.query.parameters,
        ))
      } else if (event.queryDurationMillis >= SLOW_QUERY_THRESHOLD_MS) {
        const slow_query = debugReplaceAll(event.query.sql, event.query.parameters)
        console.warn(`[SLOW QUERY] ${Math.round(event.queryDurationMillis)}ms\n${slow_query}`)
        logToFileIfOnServer(slow_query, {
          subdirectory: '/slow_queries',
          extension: '.sql',
        })
      }
      return
    }

    // deno-lint-ignore no-explicit-any
    const error_due_to_lock = (event.error as any).message.startsWith(
      'This connection is currently locked',
    )
    if (error_due_to_lock) return

    console.error('Query failed')
    console.error(event.error)

    // TODO, mask PII
    console.error(debugReplaceAll(
      event.query.sql,
      event.query.parameters,
    ))
  },
}))!

export function onProduction() {
  return !!opts && opts.host !== 'localhost'
}

export default db
