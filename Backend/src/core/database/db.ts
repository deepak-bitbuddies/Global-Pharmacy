import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"

import { env } from "../config/env.js"
import { logger } from "../logger/logger.js"

/**
 * Neon's pooled endpoints (hostname containing "-pooler") run PgBouncer in transaction mode, where a
 * prepared statement doesn't survive between queries — so statements can only be prepared on a
 * direct connection. That matters for speed: unprepared, every parameterised query (nearly all of
 * them) costs two round trips (the driver first asks the server for the parameter types), versus
 * one once prepared. With the database ~300 ms away that is the difference between ~0.9 s and
 * ~0.3 s per query. This long-running server keeps its own small pool, so the direct endpoint suits
 * it; a pooled URL still works, just without prepared statements.
 */
const usesPooledEndpoint = new URL(env.DATABASE_URL).hostname.includes("-pooler")

const sql = postgres(env.DATABASE_URL, {
  max: 10,
  idle_timeout: env.DB_POOL_IDLE_TIMEOUT_SECONDS,
  connect_timeout: 10,
  prepare: !usesPooledEndpoint,
})

/**
 * Drizzle runs every query through `sql.unsafe(query, params)`, and postgres.js's `unsafe()`
 * defaults to `prepare: false` regardless of the client-level `prepare` option above — so without
 * this, prepared statements would never actually be used. The proxy only changes that default for
 * Drizzle's calls (an explicit `prepare` option still wins); everything else is the real client.
 */
const drizzleClient = usesPooledEndpoint
  ? sql
  : new Proxy(sql, {
      get(target, property, receiver) {
        if (property !== "unsafe") return Reflect.get(target, property, receiver)
        return (query: string, params?: unknown[], options?: Record<string, unknown>) =>
          target.unsafe(query, params as never, { prepare: true, ...options })
      },
    })

export const db = drizzle({ client: drizzleClient })

/** The `tx` param type inside `db.transaction(async (tx) => ...)` — lets repository functions accept either `db` or an in-flight transaction so they can be composed into a caller's atomic operation. */
export type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]
export type DbOrTransaction = typeof db | DbTransaction

export async function connectDatabase(): Promise<void> {
  await sql`select 1`
  logger.info("[postgres] connected")
}

export async function disconnectDatabase(): Promise<void> {
  await sql.end({ timeout: 5 })
  logger.info("[postgres] disconnected")
}
