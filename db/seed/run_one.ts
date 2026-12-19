// Runs one command against one seed. db/seed/run.ts starts this in its own process for each seed,
// so what a seed imports (the parsed rules, natural's wordnet data, ...) is freed before the next
// seed runs, rather than every seed's imports being held at once.
import { assert } from 'std/assert/assert.ts'
import { spinner } from '../../util/spinner.ts'
import type { define } from './define.ts'

type Seed = ReturnType<typeof define>

const SEED_DUMPS_DIRECTORY = './db/seed/dumps'

export const gerund = {
  load: 'loading',
  dump: 'dumping',
  drop: 'dropping',
  recreate: 'recreating',
  reload: 'reloading',
  clear_dump: 'clearing dump',
}

const past_tense = {
  load: 'loaded',
  dump: 'dumped',
  drop: 'dropped',
  recreate: 'recreated',
  reload: 'reloaded',
  clear_dump: 'dump cleared',
}

export type SeedCommand = keyof typeof gerund

// dump_missing dumps the seed only if some of its tables have no TSV yet (deno task db:seed dump:all)
export type RunOneCommand = SeedCommand | 'dump_missing'

export function isRunOneCommand(cmd: string): cmd is RunOneCommand {
  return cmd === 'dump_missing' || cmd in gerund
}

function run(cmd: SeedCommand, seed_name: string, seed: Seed) {
  return spinner(`${gerund[cmd]} seed ${seed_name}`, async () => {
    await seed[cmd]()
    return `${seed_name} ${past_tense[cmd]}. Tables affected: ${seed.table_names.join(', ')}.`
  })
}

async function dumpMissing(seed_name: string, seed: Seed) {
  if (seed.never_dump) return

  const existing_dumps = new Set(
    Array.from(Deno.readDirSync(SEED_DUMPS_DIRECTORY)).map((f) => f.name),
  )
  const missing = seed.table_names.filter(
    (tn) => !existing_dumps.has(`${tn}.tsv`),
  )
  if (!missing.length) return

  await spinner(`dumping seed ${seed_name}`, async () => {
    await seed.dump()
    return `${seed_name} dumped. Tables affected: ${seed.table_names.join(', ')}. Previously missing: ${missing.join(', ')}.`
  })
}

if (import.meta.main) {
  const [cmd, seed_name] = Deno.args
  assert(isRunOneCommand(cmd), `Unknown seed command: ${cmd}`)
  assert(seed_name, 'Usage: run_one.ts <command> <seed file name>')

  const seed_module = await import(`./defs/${seed_name}`)
  const seed: Seed = seed_module.default || seed_module

  if (cmd === 'dump_missing') {
    await dumpMissing(seed_name, seed)
  } else {
    await run(cmd, seed_name, seed)
  }

  // Exit now rather than wait for the database pool's idle connections to time out
  Deno.exit(0)
}
