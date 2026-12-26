// Regenerates src/api/schema.d.ts from the running backend.
// openapi-typescript needs TypeScript 5 while this project uses 7, so npx runs it with its own copy.
import { spawnSync } from 'node:child_process'

const url = process.env.API_DOCS_URL ?? 'http://localhost:8080/v3/api-docs'
const { status } = spawnSync(
  `npx --yes -p openapi-typescript@7.13.0 -p typescript@5 openapi-typescript "${url}" -o src/api/schema.d.ts`,
  { stdio: 'inherit', shell: true },
)
process.exit(status ?? 1)
