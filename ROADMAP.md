# Roadmap

What comes next, in order. Nothing here is a promise. A feature enters [SPEC.md](SPEC.md) before its code is
written.

## Shipped in v0.1.3

- **A new terminal view (`T12`–`T24`):** six views, charts with deploys, one menu of filters, and an entry with its trace and surroundings.
- **Errors in the terminal (`T25`, `T26`):** 24 hours of each error, and resolve, ignore and undo with one key.
- **One error through several services is one entry (`K7`):** in the terminal, `devour errors`, the JSON API and MCP.
- **Quicker and lighter reading (`D17`):** opening a day reads only the ends of its tables, and keeps at most 2,000 KiB of it in memory.
- **Settings that are unclear are refused (`C12`),** and the message says where.
- **Website in Blood:** plain static files, with a recording of the real terminal.

## Shipped in v0.1.2

- **Faster trace lookup (`~2.3 ms`):** raw 16-byte `trace_id` pre-filter, blob-free `newest_received_at`, and `ReaderActor` + bounded 16 MiB `TraceCache` in `devour web`.
- **Streaming NDJSON export (`D20`):** `devour export --day YYYY-MM-DD` for DuckDB, Parquet, or S3 pipelines.
- **Disk I/O & network host metrics (`H19`):** `/proc/diskstats` and `/proc/net/dev` in `--host-metrics`.
- **Service Level Objectives & error budgets (`D21`):** `"slos"` in `uptime.json` and `devour slo --uptime <file>`.
- **Structured trace search (`D22`):** `--child <text>` and `--child-error yes` on `devour spans`.

## Shipped in v0.1.1

- **Log patterns (`D18`):** `devour patterns`, `GET /api/patterns`, and MCP `list_log_patterns`.
- **Trace critical path (`D19`):** `critical_path` computed automatically on single-trace queries.
- **Built-in Linux host metrics (`H19`):** `--host-metrics <seconds>` reads `/proc` directly.
- **Ingest drop and tail-aware trace sampling (`H20`):** `--drop-logs-below` and `--sample-traces`.
- **Public status & live events API (`B8`, `B9`):** `GET /api/status` and long-poll `GET /api/events`.
- **Recurring UTC quiet hours (`N10`):** `"quiet_hours"` in `uptime.json`.
- **macOS arm64 release target:** Apple Silicon binary in `release/build.sh` and `install.sh`.

## 1. Finding the cause

- **Metrics grouped** by attribute, and exemplars that lead to a trace.

## 2. A daily overview

- **Dashboards** in the terminal, kept as files.
- **Alerts on anomalies,** compared with the same hour and weekday.
- **Container & filesystem metrics** alongside built-in CPU, memory, load, disk I/O, and network.

## 3. For a team

- Logins with two roles, optional hosted status page view, and MCP tools for everything new.

## Later

- Prometheus, Loki and Tempo query APIs for Grafana, import of its dashboards and alert rules, and a service
  map.

## Not planned

Session replay, product analytics, cloud cost, on-call schedules, mobile apps, profiling and SSO.
