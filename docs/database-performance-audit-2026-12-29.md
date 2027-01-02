# Marlow database performance audit — 2026-12-29

Read-only Supabase Performance Advisor run against the dedicated `marlow` project (`hzmwyanqyftyiumcbxcm`).

## Findings

- Security Advisor: no lints returned.
- Health Advisor: no lints returned.
- Performance Advisor: 14 unindexed foreign keys and 7 unused indexes.
- The unused-index findings are expected at this stage because the social app has not yet been connected to the database and has little or no real workload. Do not drop these indexes based on this snapshot alone.

The 14 foreign-key indexes are added to the repository's source schema baseline on the performance branch. The existing primary/composite indexes already cover the other foreign-key columns.

## Safety and verification

This is a source-only change. No index was created or dropped in the live database. The 14 index definitions are reviewed against the exact foreign-key columns returned by a read-only catalog query. Re-run the Performance Advisor after a representative app workload exists; then evaluate whether any unused indexes should remain.

The live database still needs a separate reviewed migration and query-plan validation before these indexes are applied.
