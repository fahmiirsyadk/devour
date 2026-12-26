# Roadmap

What comes next, in order. Nothing here is a promise. A feature enters [SPEC.md](SPEC.md) before its code is
written.

## Shipped in `dev` (v0.2.0)

- **Log patterns (`D18`):** `devour patterns`, `GET /api/patterns`, and MCP `list_log_patterns`.
- **Trace critical path (`D19`):** `critical_path` computed automatically on single-trace queries.
- **Built-in Linux host metrics (`H19`):** `--host-metrics <seconds>` reads `/proc` directly.
- **Ingest drop and tail-aware trace sampling (`H20`):** `--drop-logs-below` and `--sample-traces`.
- **Public status & live events API (`B8`, `B9`):** `GET /api/status` and long-poll `GET /api/events`.
- **Recurring UTC quiet hours (`N10`):** `"quiet_hours"` in `uptime.json`.
- **macOS arm64 release target:** Apple Silicon binary in `release/build.sh` and `install.sh`.

## 1. Finding the cause

- **Search traces by structure,** such as a `checkout` span with a failed query below it.
- **Metrics grouped** by attribute, and exemplars that lead to a trace.

## 2. A daily overview

- **Dashboards** in the terminal, kept as files.
- **Service level objectives** with the remaining error budget, and alerts when it burns fast.
- **Alerts on anomalies,** compared with the same hour and weekday.
- **Disk and container metrics** alongside built-in CPU, memory, and load.

## 3. For a team

- Logins with two roles, optional hosted status page view, and MCP tools for everything new.

## Later

- Prometheus, Loki and Tempo query APIs for Grafana, import of its dashboards and alert rules, and a service
  map.

## Not planned

Session replay, product analytics, cloud cost, on-call schedules, mobile apps, profiling and SSO.
