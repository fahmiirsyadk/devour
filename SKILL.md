---
name: devour
description: Install, configure, and query Devour — single-binary observability (logs, traces, metrics, CPU profiles, uptime, alerts, and Sentry SDK ingest) in ~16 MB RAM.
---

# Devour Agent Skill

Use this skill when installing Devour, wiring an application to send telemetry (OTLP, Sentry SDKs, Zipkin, Prometheus, Loki, syslog, journald, Datadog, Splunk HEC), or investigating errors, latency, and service dependencies.

## 1. Install

```bash
curl -fsSL https://github.com/fahmiirsyadk/devour/releases/latest/download/install.sh | sh
```

Or with Nix flakes:

```bash
nix profile install github:fahmiirsyadk/devour
```

Verify installation and print the built-in setup guide:

```bash
devour version
devour guide
```

## 2. Start the server & verify ingest

```bash
devour serve                         # listens on 127.0.0.1:4318 (HTTP) and 127.0.0.1:4317 (gRPC)
devour doctor --send                 # verifies server health, ingest key, and storage
```

## 3. Send telemetry from an app

- **OpenTelemetry (OTLP HTTP/gRPC):**
  ```bash
  OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318 OTEL_SERVICE_NAME=my-app <cmd>
  ```
- **Sentry SDKs (tested with Node, Python and browsers; change only the DSN):**
  ```bash
  SENTRY_DSN=http://devour@127.0.0.1:4318/1 <cmd>
  ```
  Errors (with stack traces & source maps in `<data-dir>/source-maps`), logs, traces, metrics, CPU profiles, sessions, feedback, and cron check-ins arrive automatically. For browser apps, start the server with `--browser-origin https://your-app.example`.
- **Zipkin v2 traces:** `POST http://127.0.0.1:4318/api/v2/spans`
- **Logs (JSONL / journald / Datadog / Splunk HEC / syslog):**
  - `/insert/jsonline`, `/insert/elasticsearch/_bulk`, `/insert/journald`, `/api/v2/logs`, `/services/collector/event`
  - `--syslog 127.0.0.1:5140` (UDP/TCP) or `--syslog-unix /run/devour/syslog.sock`

## 4. Investigate with CLI or MCP

Connect Devour as a read-only MCP server (18 tools):

```bash
claude mcp add devour -- devour mcp --data-dir ~/devour-data
```

Or query directly from the shell (add `--json` for structured output):

```bash
devour errors --json                          # grouped errors with stack traces
devour map --since 15m --json                 # service dependency map (calls, err%, P50/P95)
devour query 'service:pay | stats count()'    # LogsQL queries (--follow for live tail)
devour count --by service --every 5m --json   # time-bucketed log counts & sums
devour spans --errors yes --json              # failing spans & critical_path
devour tui                                    # live terminal UI (1-7, :, d, Space)
```
