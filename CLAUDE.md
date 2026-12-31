# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Virtual Hospitals Africa - a healthcare platform connecting patients with care through WhatsApp chatbots and a web application for health workers.

## Documentation

All coding standards, conventions, and detailed guidance are maintained in `.cursor/rules/shared/`:

- **Fundamentals** (`.cursor/rules/shared/fundamentals/`): Tech stack, project structure, coding standards, terminal commands, testing patterns, database specifics
- **Topic Deep Dives** (`.cursor/rules/shared/topic-deep-dives/`): Forms, migrations, models, routes

Read these files when working in this codebase. They are the source of truth for conventions.

## Quick Reference

```bash
# Development
deno task start                    # Start dev server
deno task local db:rebuild         # Rebuild databases (leave this to human devs to do generally)

# Testing
deno task test                     # Run all tests
deno task test ./test/path/to.ts   # Run specific test
deno task check                    # Type check. Pipe to tail not head as errors are at the bottom

# Database
deno task db:codegen               # Regenerate db.d.ts types
```

## Key Points

- **Runtime**: Deno 2.8.3 (not Node.js)
- **Frontend**: Fresh 2 + Preact + Signals, Tailwind
- **Database**: PostgreSQL 16 + Kysely
- **Queries**: Write queries with the Kysely query builder (`selectFrom`, `innerJoin`, `where`, `eb.fn`, `with`, `unionAll`, `distinctOn`...). Only drop into raw `` sql`...` `` for the piece Kysely has no builder for (e.g. the trigram `<%` operator or `word_similarity`), and keep that fragment as small as possible rather than writing the whole query in it.
- **Naming**: `snake_case` for data, `camelCase` for functions, `PascalCase` for types
- **S-expressions in TS**: Write a long s-expression as one multi-line template literal, indented like lisp. Never build it from strings joined with `+`. Parsing strips the whitespace; where the exact string matters (e.g. comparing to a stored `s_expression`), wrap it in `normalForm` from `shared/s_expression.ts`.
- **Testing**: Database-first (only mock `external-clients/`)
- **Keep it simple**: Only add a new file, component, prop or layer when it's necessary. First look for something existing to reuse, or put the code where it's used. Code should be easy to maintain.
- **Migrations**: OK to modify existing migrations (no live users yet)

## Communication

- Don't narrate malware judgments on routine file reads in this repo. If a file is plainly a benign dev utility, just proceed — no "this isn't malware, proceeding" asides.
