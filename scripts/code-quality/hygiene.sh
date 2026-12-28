#!/usr/bin/env bash
# shellcheck disable=SC2329
set -uo pipefail

declare -A rules=(
  [rule_no_camel_case]="Found camelCase variable declarations:"
  [rule_no_node_imports]="Found node imports:"
  [rule_test_files_naming]="Files in /test that aren't tests, json, nor helpers:"
  [rule_no_db_imports_in_frontend]="components/ and islands/ should never import from db/:"
  [rule_no_only_in_tests]="Found .only( in test files (remove before committing):"
  [rule_imports_at_the_start]="Found import statement later in the file"
  [rule_migrator_deno_json_matches_deno_json]="migrator_deno.json differs from deno.json (copy the entry from deno.json):"
  [rule_deno_versions_match]="Dockerfiles and .yml files must all use the same Deno version:"
)

rule_no_camel_case() {
  # Specific camelCase variable names that are allowed
  local allowed_camel_case_variables=(
    createCommand
    loadMore
    getEmployees
    onClick
    defaultValue
    tableClassName
    tdClassName
    clipPath
    fsRoutes
    parseSExpressionAsInsertableFinding
  )

  # Functions/patterns that create functions
  local function_creators=(
    spy
    stub
    memoize
    ruleRunner
    timeMiddlewareCallNext
    once
    logArgsOnError
    deduplicate
    collapse
    simpleBaseQuery
    cacheable
    'pick\('
  )

  # Build the negative lookaheads for allowed variable names
  local allowed_pattern=""
  for name in "${allowed_camel_case_variables[@]}"; do
    allowed_pattern+="(?!${name})"
  done

  # Build the negative lookaheads for function creators
  local creators_pattern=""
  for creator in "${function_creators[@]}"; do
    creators_pattern+="(?! ${creator})"
  done

  local pattern="const ${allowed_pattern}([a-z]\w*[A-Z]\w*)(:| =| of| in)(?! \(.+\) =>)(?! \(\))(?! async)${creators_pattern}\s"

  ! rg -n --pcre2 --color=always "$pattern" --glob '**/*.ts' --glob '**/*.tsx'
}

rule_no_node_imports() {
  ! rg -n --pcre2 --color=always "from 'node:" \
    --glob '!scripts/code-quality/hygiene.sh' \
    --glob '!backend/local_storage.ts'
}

rule_test_files_naming() {
  ! find test -type f \
    ! -name '*test.ts' \
    ! -name '*test.tsx' \
    ! -name '*json' \
    ! -path 'test/_helpers/*' \
    ! -name '_setup.ts' \
    ! -name '.DS_Store' \
    ! -path 'test/_route.ts' \
    | grep .
}

rule_no_db_imports_in_frontend() {
  ! rg -n --pcre2 --color=always "from ['\"].*db/" components islands util shared
}

rule_imports_at_the_start() {
  # Flag inline import() type expressions (e.g. import('./types.ts').Foo) outside of actual import statements
  ! rg -n --pcre2 --color=always '^\s*(?!import\b).*\bimport\(' \
    --glob '**/*.ts' \
    --glob '**/*.tsx' \
    --glob '!util.ts' \
    --glob '!repl.ts' \
    --glob '!scripts/dev-environment/generate_repl.ts' \
    --glob '!db/migrate.ts' \
    --glob '!db/seed/run.ts' \
    --glob '!db/seed/run_one.ts'
}

rule_migrator_deno_json_matches_deno_json() {
  # The migrator image (Dockerfile.migrator) runs with migrator_deno.json, a subset of deno.json.
  # Each import and task in it must be identical to deno.json's, so the migrator runs the app's versions.
  ! jq -rn --slurpfile app deno.json --slurpfile migrator migrator_deno.json '
    ["imports", "tasks"][] as $section
    | $migrator[0][$section] | to_entries[]
    | select(.value != $app[0][$section][.key])
    | "\($section).\(.key): \(.value) in migrator_deno.json, \($app[0][$section][.key] // "missing") in deno.json"
  ' | grep .
}

rule_deno_versions_match() {
  # Lists every image tag and setup-deno version, e.g. Dockerfile:1:denoland/deno:alpine-2.8.3
  # --hidden so that .github is searched
  local pins
  pins=$(rg -no --no-heading --sort path --hidden 'denoland/deno:\S+|deno-version:\s*\S+' . \
    --glob '*Dockerfile*' \
    --glob '*.yml' \
    --glob '*.yaml' \
    --glob '!.git/' \
    --glob '!.claude/')

  # Compares only the numbers, so that alpine-2.8.3 and v2.8.3 are the same version. One without
  # any, like latest, is left empty and so differs from the rest.
  local versions
  versions=$(sed -E 's/.*:[^0-9]*//; s/[^0-9.].*//' <<< "$pins" | sort -u)

  if [[ $(wc -l <<< "$versions") -ne 1 ]]; then
    echo "$pins"
    return 1
  fi
}

rule_no_only_in_tests() {
  ! rg -n --pcre2 --color=always '^(?!\s*\/\/).*(?:\.only\(|only:\s*true)' test --glob '!test/_helpers/*'
}

# Main: run all rules in parallel and collect results
main() {

  # Ensure ripgrep installed
  which rg > /dev/null || {
    echo "Install ripgrep"
    echo "$ brew install ripgrep"
    exit 1
  }

  # Ensure jq installed
  which jq > /dev/null || {
    echo "Install jq"
    echo "$ brew install jq"
    exit 1
  }

  # Verify all non-main functions are registered
  local defined_fns
  defined_fns=$(declare -F | awk '{print $3}' | grep -v 'main')
  for fn in $defined_fns; do
    if ! [[ -v rules[$fn] ]]; then
      echo "ERROR: Rule function '$fn' has no entry in rules array"
      exit 1
    fi
  done

  local tmpdir
  tmpdir=$(mktemp -d)
  trap 'rm -rf "$tmpdir"' EXIT

  # Run each rule in background, capturing output to temp files
  local pids=()
  for rule in "${!rules[@]}"; do
    $rule > "$tmpdir/$rule" 2>&1 &
    pids+=($!)
  done

  # Wait for all and collect exit codes
  local failed=0
  for pid in "${pids[@]}"; do
    if ! wait "$pid"; then
      failed=1
    fi
  done

  # Print output from any failed rules (non-empty files)
  for rule in "${!rules[@]}"; do
    if [[ -s "$tmpdir/$rule" ]]; then
      echo "${rules[$rule]}"
      cat "$tmpdir/$rule"
      echo
    fi
  done

  exit $failed
}

main
