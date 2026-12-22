#!/usr/bin/env bash
# Runs Pawly's real SQL files in a throwaway local database, in the order SUPABASE.md gives,
# then runs the security tests. Needs a local PostgreSQL (psql as user postgres).
set -e
cd "$(dirname "$0")/../.."
DB=pawly_test
P="psql -v ON_ERROR_STOP=1 -q -X"
sudo -u postgres dropdb --if-exists $DB; sudo -u postgres createdb $DB
run(){ echo "· $1"; grep -vE "^create extension if not exists pg_(cron|net)" "$1" | sudo -u postgres $P -d $DB >/dev/null 2>/tmp/pawly_sql_err || { cat /tmp/pawly_sql_err; exit 1; }; }
run tests/sql/00_supabase_stub.sql
for f in schema shop grants accounts masters_verification shops_admin_only delete_account partner push push_status prelaunch_fixes cloud_data work_hours push_secret visit_close admin partner_push owner_push_hy partner_profile days_off partner_clients staff community community; do run supabase/$f.sql; done   # community twice: it must be safe to run again
sudo -u postgres python3 tests/sql/test_security.py $DB
