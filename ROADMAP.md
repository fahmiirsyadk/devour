# Roadmap

What comes next, in order. Nothing here is a promise. A feature enters [SPEC.md](SPEC.md) before its code is
written.

## Ready for the next release

- **Set up by an agent, without MCP (`J1`–`J6`):** `devour guide`, `devour doctor`, and messages that say what to run next.
- **Errors with their stack trace (`K8`):** the last event of a group in the terminal, `devour errors <id>`, the JSON API and MCP.
- **Sentry SDKs (`H21`–`H27`):** errors, logs, traces, metrics, sessions, feedback and check-ins, after only the DSN is changed.
- **Web pages (`H24`, `H28`, `K9`):** they may send from the sites that you name, and source maps show the code of the source.
- **Metrics (`D23`, `D10`):** series added up by attribute, longer times, percentiles of exponential and native histograms, and the trace of an exemplar.
- **Alerts (`W12`, `W13`, `N10`, `U14`):** percentiles, one metric divided by another, quiet hours for one destination, and new rules without a restart.
- **All events and links of a span (`D2`),** and metrics in `devour export` (`D20`).
- **Counting logs (`D25`, `D26`):** `devour count` in groups by attribute, with sums, and `--where` with `!=`, `>=`, `<=`, `>` and `<`.
- **Queries in LogsQL (`Y1`–`Y14`):** `devour query`, `GET /api/query` and MCP `query_logs` speak the language of VictoriaLogs, and are answered from the columns where these tell it.
- **More senders (`H31`–`H35`):** JSON lines, Elasticsearch bulk and syslog.
- **A closed day is whole in its `.db` (`S18`):** also when `devour web` had it open. Before, its data stayed in the `-wal` file, and a copy of the `.db` alone was empty.
- **Logs by column (`S14`–`S17`):** `serve` also keeps the logs of today and yesterday by column, so that counts read only what is asked for.
- **Live updates that hold nothing up (`B9`):** `GET /api/events` waits without a thread, so other requests are answered meanwhile.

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

## 0. Logs

In this order:

1. journald, Datadog and Splunk as senders;
2. retention by disk space, alerts on a query, live tailing of a query.

## 1. Finding the cause

- **CPU profiles** over OTLP: which functions took the time of a service, and of one span.

## 2. A daily overview

- **Web dashboard (`X1`–`X11`, `L10`):** static files in `dashboard/` that read the JSON API. In this order:
  1. counts over time (`D27`) and the version in `/api/state` (`B6`);
  2. connecting, overview, services, errors, logs and spans;
  3. metrics, profiles and uptime;
  4. your own panels (`X9`).
- **Dashboards** in the terminal, kept as files.
- **Alerts on anomalies,** compared with the same hour and weekday.
- **Container & filesystem metrics** alongside built-in CPU, memory, load, disk I/O, and network.

## 3. For a team

- Logins with two roles, optional hosted status page view, and MCP tools for everything new.

## Later

- Prometheus, Loki and Tempo query APIs for Grafana, import of its dashboards and alert rules, and a service
  map.

## Not planned

Session replay, product analytics, cloud cost, on-call schedules, mobile apps and SSO.
