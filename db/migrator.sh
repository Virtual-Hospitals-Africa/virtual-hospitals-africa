#!/usr/bin/env bash
# Default command of the migrator image (Dockerfile.migrator). Restores the SNOMED/ICD-10 base dump
# only into a database that doesn't have it yet, then runs migrations and loads seeds, so it is
# safe to run against a populated database.
set -euo pipefail

echo "Migrator built from commit ${GIT_COMMIT:-unknown}"

has_snomed=$(psql "$DATABASE_URL" -tAc "select to_regclass('public.snomed_concept') is not null")

if [ "$has_snomed" = "t" ]; then
  echo "snomed_concept already exists; not restoring db/dumps/snomed"
else
  deno task db:restore snomed
fi

# Separately rather than as db:migrate all, so the migration process has exited before seeds run
deno task db:migrate latest
deno task db:seed load
