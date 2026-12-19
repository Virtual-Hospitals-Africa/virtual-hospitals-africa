import last from '../../util/last.ts'
import { assert } from 'std/assert/assert.ts'
import sortBy from '../../util/sortBy.ts'
import { gerund, type RunOneCommand, type SeedCommand } from './run_one.ts'

// Only seed names are held here. Each seed runs in its own process (run_one.ts), so the memory a
// seed's imports take is freed before the next seed runs.
export const seed_targets = sortBy(
  Array.from(Deno.readDirSync('./db/seed/defs'))
    .filter((seed_file) => seed_file.isFile)
    .map((seed_file) => seed_file.name),
  (key) => {
    const numeric = parseInt(key.split('_')[0])
    if (isNaN(numeric)) {
      throw new Error('Seed file names must start with a number. Got: ' + key)
    }
    return numeric
  },
)

type TargetFindResult =
  | { type: 'found'; name: string }
  | { type: 'not_found' }
  | { type: 'ambiguous'; matching: string[] }

function findTarget(target: string): TargetFindResult {
  const target_file = last(target.split('/'))
  assert(target_file)
  const matching = seed_targets.filter((it) => it.includes(target_file))
  switch (matching.length) {
    case 1:
      return { type: 'found', name: matching[0] }
    case 0:
      return { type: 'not_found' }
    default:
      return { type: 'ambiguous', matching }
  }
}

async function runInOwnProcess(cmd: RunOneCommand, seed_name: string) {
  const child = new Deno.Command(Deno.execPath(), {
    args: ['task', '--quiet', 'run:trusted', 'db/seed/run_one.ts', cmd, seed_name],
    stdin: 'inherit',
    stdout: 'inherit',
    stderr: 'inherit',
  }).spawn()
  const { code } = await child.status
  if (code) {
    throw new Error(`Seed ${seed_name} failed to ${cmd} (exit code ${code})`)
  }
}

export async function load(target?: string) {
  await seedRun('load', target)
}

export async function dump(target?: string) {
  await seedRun('dump', target)
}

export async function drop(target?: string) {
  await seedRun('drop', target)
}

export async function recreate(target?: string) {
  await seedRun('recreate', target)
}

export async function reload(target?: string) {
  await seedRun('reload', target)
}

export async function clear_dump(target: string) {
  assert(target, 'clear_dump requires a target')
  await seedRun('clear_dump', target)
}

export async function dumpAll() {
  for (const seed_name of seed_targets) {
    await runInOwnProcess('dump_missing', seed_name)
  }
}

export async function loadRecreating(targets: string[]) {
  const to_recreate = targets.map((target) => {
    const result = findTarget(target)
    if (result.type === 'not_found') {
      console.error(
        `No seed found matching ${target}. Valid targets:\n${
          seed_targets.join(
            '\n',
          )
        }`,
      )
      Deno.exit(1)
    }
    if (result.type === 'ambiguous') {
      console.error(
        `Multiple seeds found matching ${target}. Please be more specific. Valid targets:\n${
          seed_targets.join(
            '\n',
          )
        }`,
      )
      Deno.exit(1)
    }
    return result.name
  })

  for (const seed_name of seed_targets) {
    const cmd = to_recreate.includes(seed_name) ? 'recreate' : 'load'
    await runInOwnProcess(cmd, seed_name)
  }
}

export async function seedRun(cmd: SeedCommand, target?: string) {
  let targets = seed_targets
  if (target) {
    const result = findTarget(target)
    if (result.type === 'not_found') {
      console.error(
        `Please specify a valid target as in\n\n  deno task db:seed ${cmd} ${seed_targets[0]}\n\nValid targets:\n${seed_targets.join('\n')}`,
      )
      Deno.exit(1)
    }
    if (result.type === 'ambiguous') {
      console.error(
        `Multiple seeds found matching ${target}. Please be more specific. Valid targets:\n${
          seed_targets.join(
            '\n',
          )
        }`,
      )
      Deno.exit(1)
    }
    targets = [result.name]
  }

  for (const seed_name of targets) {
    await runInOwnProcess(cmd, seed_name)
  }
}

function isRecognizedCommand(cmd: string): cmd is SeedCommand | 'create' {
  return cmd === 'create' || cmd in gerund
}

async function main() {
  const [cmd, target] = Deno.args
  if (cmd === 'dump:all') {
    return dumpAll()
  }
  if (!isRecognizedCommand(cmd)) {
    console.error(
      'Please provide a valid command name as in\ndeno task db:seed $cmd\nAvailable commands:',
    )
    Object.keys(gerund).concat(['create']).forEach((it) => console.error(`  ${it}`))
    Deno.exit(1)
  }
  if (cmd === 'create') {
    // Imported here, as it loads the database layer, which running seeds leaves to each seed's process
    const { default: createSeed } = await import('../createSeed.ts')
    return createSeed(target)
  }
  await seedRun(cmd, target)
}

if (import.meta.main) {
  await main()
}
