#!/usr/bin/env bash
set -euo pipefail
# CI-only synthetic sessions, never target a hosted database.
[[ "$(psql -XAt -v ON_ERROR_STOP=1 -c "select current_database() || ':' || current_user")" == "ltreee_migration_test:postgres" ]]
[[ "$(psql -XAt -v ON_ERROR_STOP=1 -c 'select count(*) from public.seo_generation_attempts')" == "0" ]]
dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
for i in {1..8}; do
  (
    psql -XAt -v ON_ERROR_STOP=1 -c "SET ROLE service_role; SELECT public.reserve_seo_generation('00000000-0000-4000-8000-000000000011',20,200,2)->>'status';" > "$dir/user-$i"
  ) &
done
wait
[[ "$(grep -hxc reserved "$dir"/user-* | awk '{s+=$1} END{print s}')" == "1" ]]
[[ "$(grep -hxc busy "$dir"/user-* | awk '{s+=$1} END{print s}')" == "7" ]]
psql -X -v ON_ERROR_STOP=1 -c 'UPDATE public.seo_generation_attempts SET lease_until=clock_timestamp()-interval '\''1 second'\'';'
for i in {1..8}; do
  (
    psql -XAt -v ON_ERROR_STOP=1 -c "SET ROLE service_role; SELECT public.reserve_seo_generation('00000000-0000-4000-8000-00000000002$i',20,200,2)->>'status';" > "$dir/global-$i"
  ) &
done
wait
[[ "$(grep -hxc reserved "$dir"/global-* | awk '{s+=$1} END{print s}')" == "2" ]]
[[ "$(grep -hxc busy "$dir"/global-* | awk '{s+=$1} END{print s}')" == "6" ]]
echo 'Concurrent SEO admission verified (1 per account, 2 globally)'
