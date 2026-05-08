---
status: investigating
trigger: "Module not found: Can't resolve '@/lib/db/prisma'"
symptoms:
  expected: "Project builds and runs demands API"
  actual: "Build fails with Module not found error"
  reproduction: "Run npm run dev and access /api/demands"
created: 2026-05-06
updated: 2026-05-06
---

# Current Focus
hypothesis: "Stale imports in DemandService.ts and API routes referencing non-existent @/lib/db/prisma"
next_action: "Verify current file contents and check for any remaining stale imports"

# Evidence
- grep search project-wide for "@/lib/db/prisma" returned no hits in source code, only in next.js logs.
- DemandService.ts has "import { prisma } from \"@/lib/db\";" which is correct.

# Eliminated
- None yet.

