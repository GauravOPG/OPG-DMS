OPG Mobility & Power — DMS Development Database & Code Backup
Created: 13-Dec-2026 (Asia/Kolkata)

Contents:
1. code/
   Complete workspace source code (artifacts/, lib/, scripts/, docs/, package.json, pnpm-lock.yaml, replit.md).
   Excludes node_modules/, dist/, .git/, caches, and all environment secrets.

2. database/
   - opg-dms-dev-db-2026-12-13.sql  (Plain SQL dump — restore with psql)
   - opg-dms-dev-db-2026-12-13.dump (PostgreSQL custom format — restore with pg_restore)

Quick Restore Steps:
- Code:
    cd code
    pnpm install
    pnpm run typecheck
- Database (plain SQL):
    psql "$TARGET_DATABASE_URL" -f database/opg-dms-dev-db-2026-12-13.sql
  OR (custom format):
    pg_restore --no-owner --no-privileges --clean --if-exists -d "$TARGET_DATABASE_URL" database/opg-dms-dev-db-2026-12-13.dump
- After restoring DB, re-apply BI views if needed:
    pnpm --filter @workspace/scripts run reapply:bi-grants
