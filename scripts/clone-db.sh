#!/bin/sh
# One-shot job: copies the public schema of the online Supabase DB into the local Postgres.
# Read-only on the source (pg_dump only reads). Never writes to Supabase.
# Skips if the local DB already holds the clone, so local edits are never overwritten.
set -eu
export PGPASSWORD="$POSTGRES_PASSWORD"
LOCAL="-h db -U $POSTGRES_USER -d $POSTGRES_DB"

until pg_isready $LOCAL -q; do sleep 1; done

if [ "$(psql $LOCAL -tAc "select to_regclass('public.instruments') is not null")" = "t" ]; then
  echo "clone: local database already populated, skipping."
  exit 0
fi
if [ -z "${SUPABASE_DB_URL:-}" ]; then
  echo "clone: SUPABASE_DB_URL is not set and the local database is empty." >&2
  exit 1
fi

echo "clone: dumping public schema from Supabase (read-only)..."
PGPASSWORD= pg_dump "$SUPABASE_DB_URL" --schema=public --no-owner --no-privileges --format=custom --file=/tmp/supabase.dump
echo "clone: restoring into local database..."
# Errors about Supabase-only objects are reported but don't stop the restore.
pg_restore $LOCAL --no-owner --no-privileges /tmp/supabase.dump || echo "clone: pg_restore reported errors (see above)."
rm -f /tmp/supabase.dump

psql $LOCAL -v ON_ERROR_STOP=1 -tAc "select 'clone: ' || string_agg(t || '=' || n, ' ') from (
  select 'instruments' t, count(*) n from instruments union all select 'documents', count(*) from documents
  union all select 'chunks', count(*) from chunks union all select 'tenders', count(*) from tenders
  union all select 'requirements', count(*) from requirements) x"
echo "clone: done."
