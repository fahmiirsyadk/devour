# Roadmap

What comes next, in order. Nothing here is a promise. A feature enters [SPEC.md](SPEC.md) before its code is
written.

## In `dev`, not released

- **A dashboard for the browser (`X1`–`X19`):** nine views, logs narrowed by their fields and shown with what is around them, a heatmap that answers what differs in a marked part, a flame graph in Profiles (`D24`, `X16`), and your own panels,
  in `dashboard/`. Releases bundle `devour-dashboard.tar.gz`, `release/install.sh` and `devour update` keep it in `../share/devour/dashboard` (`V2`–`V4`), and `devour web` serves it automatically (`B10`, `--dashboard none` disables it).
- **One entry for each trace (`D29`):** `devour spans --roots yes`, over HTTP and MCP too.
- **Objectives over HTTP (`B11`):** `GET /api/slo`.
- **Counting over time from the columns (`D27`):** `devour count --every` no longer reads the logs themselves, and the steps of a small group add up to its
  count.

## Shipped in v0.2.1

- **A quicker service map (`D28`, `S10`):** less than a third of the time, and less memory; `db.system.name` and `service.peer.name`; a map that is cut says so.

## Shipped in v0.2.0

- **LogsQL query engine &amp; columnar log store (`Y1`–`Y15`, `S14`–`S17`, `W14`, `T28`):** `devour query` (including `--follow` live tail), `GET /api/query`, MCP `query_logs`, TUI `:` LogsQL bar, and LogsQL alerts. `.columns` v4 uses per-column raw DEFLATE level 1, indexes `_time` and OTLP resource attributes, supports month/year bucketing, and accelerates heavy pipes (`stats`, `facets`, `math`, `format`, `replace`, `set_stream_fields`, `extract`, `sample`, `running_stats`, `stream_context`).
- **Service dependency map (`D28`, `T29`):** `devour map`, `GET /api/map`, MCP `service_map`, and TUI `d` overlay in Services (with external DB/HTTP targets, call count, error %, P50/P95).
- **Trace waterfall redesign &amp; CPU profiles (`H29`, `T27`):** TUI waterfall with tree connectors, critical path highlight, timeline ruler, and `Space` subtree fold/unfold; OTLP v1.12 and Sentry CPU profiles with span correlation.
- **Counting logs over time (`D25`–`D27`) &amp; disk-cap retention (`R9`–`R10`):** `devour count --by --sum --every <dur>` (up to 240 time buckets across CLI, HTTP API, MCP) and `--retention-mb`.
- **Expanded ingest (`H21`–`H38`, `C21`):** Sentry SDKs + source maps, Zipkin v2 JSON traces (`/api/v2/spans`), journald, Datadog, Splunk HEC, JSON lines, Elasticsearch bulk, and syslog over UDP, TCP, and Unix stream socket (`--syslog-unix`).
- **Set up by an agent (`J1`–`J6`) &amp; stack traces (`K8`, `K9`):** `devour guide`, `devour doctor`, error stack traces in TUI/CLI/API/MCP.
- **Metrics, alerts &amp; storage polish (`D2`, `D10`, `D20`, `D23`, `W12`, `W13`, `N10`, `U14`, `B6`, `B9`, `S18`):** sum-by metrics, native/exponential histograms, exemplars, hot-reloaded alert rules, threadless `/api/events`, `"version"` in `/api/state`, whole closed `.db` days, and Blood 0.0.28 upgrade.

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

## 1. A daily overview

- **Dashboards** in the terminal, kept as files.
- **Alerts on anomalies,** compared with the same hour and weekday.
- **Container & filesystem metrics** alongside built-in CPU, memory, load, disk I/O, and network.

## 2. For a team

- Logins with two roles, optional hosted status page view, and MCP tools for everything new.

## Later

- Prometheus, Loki and Tempo query APIs for Grafana, and import of its dashboards and alert rules.

## Not planned

Session replay, product analytics, cloud cost, on-call schedules, mobile apps and SSO.
