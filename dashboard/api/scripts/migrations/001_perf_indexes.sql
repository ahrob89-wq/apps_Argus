-- ============================================================================
-- Migration: 001_perf_indexes
-- Purpose: Add covering and partial indexes tailored for Argus Dashboard API
--          read patterns (overview telemetry, event filtering, active tracking,
--          and paginated backups).
--
-- Usage:
--   Run once in the Supabase SQL Editor.
--   Note: If applying manually via `psql` on a large live production table,
--   run each statement individually with `CREATE INDEX CONCURRENTLY IF NOT EXISTS`
--   (outside a transaction block) to avoid blocking concurrent writes.
-- ============================================================================

-- 1. Covering index for 7-day overview telemetry & recent event scans (enables Index-Only Scans)
CREATE INDEX IF NOT EXISTS idx_security_events_guild_created_severity
  ON public.security_events (guild_id, created_at DESC, id DESC)
  INCLUDE (severity);

-- 2. Composite index for severity-filtered security events & daily warning/critical counts
CREATE INDEX IF NOT EXISTS idx_security_events_guild_severity_created
  ON public.security_events (guild_id, severity, created_at DESC, id DESC);

-- 3. Partial index covering only active silent_tracking rows (keeps index compact & fast)
CREATE INDEX IF NOT EXISTS idx_silent_tracking_active_guild_expires
  ON public.silent_tracking (guild_id, expires_at DESC, started_at DESC, id DESC)
  WHERE status = 'active';

-- 4. Composite index matching the exact ORDER BY (created_at DESC, id DESC) for paginated backups
CREATE INDEX IF NOT EXISTS idx_server_backups_guild_created_id
  ON public.server_backups (guild_id, created_at DESC, id DESC);
