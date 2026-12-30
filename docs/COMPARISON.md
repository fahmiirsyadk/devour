# Feature comparison

What Devour does, compared with similar products, feature by feature. It is the list of what is missing for
parity, and the measured speed and memory. The same questions are asked of every product. Where the answer is
unknown, the table says so, and nothing is counted as a gap or a win that has not been checked.

Checked on 29 December 2026. Devour's column comes from [SPEC.md](../SPEC.md), [LIMITATIONS.md](LIMITATIONS.md),
[USAGE.md](USAGE.md) and [LOGSQL.md](LOGSQL.md). Measured numbers come from [BENCHMARKS.md](BENCHMARKS.md).

## Method

- **Products:** Grafana Loki (its latest docs, v3 line) and Jaeger 2.23 (its docs). Speed and memory were measured for
  Tempo, VictoriaTraces, OpenObserve and Jaeger; see below.
- **Not included:** Grafana Tempo and OpenObserve appear only in the speed table. Prometheus, SigNoz, Uptrace and
  Grafana itself (a user interface over the others) are not compared.
- **Legend:** **Yes**, **Partly** (with the limit written in the cell), **No**, and **?** for "not confirmed in the
  pages read". **?** is not a no.
- **Scope:** features are compared per row, with no product's features grouped to look bigger or smaller. A **No**
  marked *by design* means the product's goal excludes it (for example, a cluster on one machine).

## Feature matrix

### Ingest

| Feature | Devour | Loki | Jaeger |
|---|---|---|---|
| OpenTelemetry logs | Yes | Yes (`/otlp/v1/logs`) | No |
| OpenTelemetry traces | Yes | No | Yes (OTLP HTTP and gRPC) |
| OpenTelemetry metrics | Yes | No | No |
| OpenTelemetry profiles | Yes (v1.12) | No | No |
| Prometheus remote write | Yes (not 2.0, no native histograms) | No | No |
| Loki push | Yes | Yes (native) | No |
| JSON lines | Yes | ? | No |
| Elasticsearch bulk | Yes | No | No |
| Syslog (RFC 3164 and 5424, CEF) | Yes (UDP, TCP and Unix stream sockets; no TLS) | ? | No |
| Zipkin v1 and v2 | Yes (v2 JSON at `/api/v2/spans`, H38) | ? | Yes |
| Sentry SDK (errors, logs, traces, metrics, profiles, sessions, feedback, check-ins) | Yes | No | No |
| Browser pages (with their own key and allowed sites) | Yes | ? | ? |
| Source maps for stack traces | Yes | ? | ? |
| Host metrics on Linux (`/proc`) | Yes | No | No |
| Scrape of `/metrics` pages | Yes | No | No |
| Drop or sample before storing | Yes (`--drop-logs-below`, `--sample-traces`) | ? | Yes (sampling) |
| Session replay | No (not planned) | No | No |

### Storage and retention

| Feature | Devour | Loki | Jaeger |
|---|---|---|---|
| Single binary, no separate database | Yes (7.4 MB) | Yes (monolithic mode) | Yes, but needs a storage backend |
| Time-based retention | Yes (`--retention-days`, by days that hold data) | Yes (global and per stream, off by default) | ? |
| Retention per service or per stream | No | Yes (`retention_stream`, label selectors) | ? |
| Retention by disk space | Yes (`--retention-mb`, R9) | ? | ? |
| Delete single logs | No | ? | ? |
| Snapshots or consistent backups | Partly (a closed day is whole in its `.db`, S18) | ? | ? |
| Cluster, replication, high availability | No (*by design*: one machine) | Yes | Yes (with distributed backends) |
| Multi-tenant | No (*by design*) | Yes (`X-Scope-OrgID`) | ? |

### Querying

| Feature | Devour | Loki | Jaeger |
|---|---|---|---|
| Logs query language | LogsQL, except storage details, see [LOGSQL.md](LOGSQL.md) | LogQL | n/a |
| Metric queries | `devour metrics`, sums by attribute and points only | Yes (metric queries over logs) | n/a |
| Live tail of logs | Yes (`devour tui`, `/api/events`) | ? | n/a |
| Live tail of a query | Yes (`devour query --follow`, Y15; `devour tui --query`, T28) | ? | n/a |
| Facets and field values | Yes (`facets`, `field_names`, `field_values`) | ? | n/a |
| Context around a log (stream context) | Yes | ? | n/a |
| Log patterns (similar lines grouped) | Yes (`devour patterns`) | ? (`pattern` parser only) | n/a |
| Trace search by tag and duration | Yes | n/a | Yes |
| Trace search by structure (child spans, errors) | Yes (`--child`, `--child-error`) | n/a | ? |
| Critical path of a trace | Yes | n/a | ? |
| Service dependency or service map | Yes (`devour map`, `/api/map`, TUI `d`, D28/T29) | n/a | Yes (one hop; deep dependency graph) |
| Service-level metrics from traces (RED) | Yes (`devour services`) | n/a | Yes (SPM, off by default) |
| Error groups with stack traces | Yes (K1, K7, K8) | n/a | No |
| SLOs and error budgets | Yes (`devour slo`) | n/a | No |
| Export as files | Yes (`devour export`, NDJSON per day) | ? | ? |
| Query limits (time, memory, rows) | Yes (result size: 16 MiB over HTTP and MCP, 64 MiB otherwise) | Yes (per-tenant limits) | Yes (`search.maxLimit`, `maxLookback`) |

### Alerts and checks

| Feature | Devour | Loki | Jaeger |
|---|---|---|---|
| Alerts on logs (count over a window) | Yes (W1) | Yes (ruler, Alloy) | No |
| Alerts on a query | Yes (W14, LogsQL query rules) | ? | No |
| Alerts on metrics | Yes (W2) | ? | No |
| Alerts on errors (new groups) | Yes (W10) | No | No |
| Alerts on requests (rate, errors, latency) | Yes (W9) | No | No |
| Notification channels | Slack, Discord, Teams, Telegram, PagerDuty, email, webhook | Via Alertmanager | No |
| Uptime checks (URL, DNS, certificate, heartbeat) | Yes | No | No |
| Quiet hours and pauses | Yes (N10, pauses per destination) | ? | No |

### Interfaces

| Feature | Devour | Loki | Jaeger |
|---|---|---|---|
| Terminal interface | Yes (`devour tui`, six views) | No | No |
| Web interface | No (the dashboard X1 is specified, not built) | Through Grafana | Yes |
| Read-only JSON HTTP API | Yes (`devour web`) | Yes | Yes (`/api/v3`, gRPC) |
| Command-line tool | Yes (`devour`) | ? | ? |
| MCP server for models | Yes (`devour mcp`) | No | Yes (`/api/ai/mcp`) |
| Grafana data source | No | Yes (native) | Yes (embedded mode for the Grafana plugin) |

### Operations and security

| Feature | Devour | Loki | Jaeger |
|---|---|---|---|
| Logins and roles | No | No (a proxy must do it) | ? |
| Ingest keys | Yes (`devour key`, hashes, per origin for browsers) | Tenant header only | ? |
| TLS in the program | No (proxy in front; checks need TLS 1.3) | No (proxy) | ? |
| Secret masking | Yes (G7, a safety net, not a guarantee) | ? | ? |
| Tested on a long run | Short soak runs only (see [LIMITATIONS.md](LIMITATIONS.md)) | Vendor claim, not checked here | ? |
| Platforms tested | Linux x86-64 well; arm64 partly; macOS core only | ? | ? |
| License | Check the repository's `LICENSE` | ? | ? |

## Speed and memory (measured)

Measured on one laptop (Intel Core i3-1315U, 40 GB memory, NVMe, Ubuntu 26.10), one program at a time, default
settings, on mains power. Details and the exact method are in [BENCHMARKS.md](BENCHMARKS.md).

### Traces (25 December 2026)

Taking in spans, 8 clients, 512 spans per request.

| | Devour | Tempo 3.1.2 | VictoriaTraces 0.13.0 | OpenObserve 1.3.0 | Jaeger 2.23.0 (Badger) |
|---|---|---|---|---|---|
| Spans per second | 603,000 | 164,000 | 135,000 | 105,000 | 9,600 |
| Peak memory, without file cache | 10 MiB | 1,956 MiB | 534 MiB | 1,224 MiB | 1,323 MiB |
| Disk per span | 49 bytes | 139–223 bytes | 61 bytes | 170–213 bytes | 360 bytes |
| Program size | 7.4 MB | 115 MB | 25 MB | 523 MB | 114 MB |
| Finding one trace | 2.4 ms (`devour web`), 10.6 ms (CLI) | 230 ms | 11 ms | 371 ms | 3.2 ms |

Jaeger found one trace faster than Devour's CLI (3.2 ms against 10.6 ms). Devour's JSON API (`devour web`, with its trace
cache) is the fastest of the group. Devour's disk use per span is the lowest measured.

### Logs (29 December 2026, processor held at 1.2 GHz)

500,000 logs with five attributes, Devour only. Queries are in [BENCHMARKS.md](BENCHMARKS.md).

| | Devour |
|---|---|
| Taking them in | 1.14 s |
| CPU per log | 12 µs |
| Peak memory while taking in | 14 MiB |
| Disk per log | 49 bytes |

### Not measured

Loki, logs in Jaeger, and Grafana. No speed or memory claim is made for them.

### Caveats

- One laptop, one run at a time, and results vary by up to 28% between runs for Devour.
- Tempo ran without its default rate limit, because that limit would have decided the result.
- Devour's numbers include secret masking, which it does by default.
- The log numbers were measured with the processor held at 1.2 GHz, so all times are longer than usual.
- Memory and disk claims of vendors are not used here.

## Gaps: a to-do list for parity

Ordered by what most blocks parity, then by effort. Each item must get its entry in [SPEC.md](../SPEC.md) first (R1),
with its time limits and events in the environment (R14, R17), before any code. Items already on the roadmap are
marked with it.

1. ~~Syslog ingest~~: done (H34), without TLS, compression and Unix sockets.
2. ~~JSON lines and Elasticsearch bulk ingest~~: done (H31–H33). journald, Datadog and Splunk remain.
3. **Retention by disk space** (absolute and percentage). Devour keeps days, not disk space. Already on the roadmap.
4. **Alerts on a query** (a LogsQL expression with a stats pipe). Already on the roadmap.
5. **Live tail of a query.** `devour tui` tails logs, not a query. Already on the roadmap.
6. **Retention per service or per stream** (label selectors, a minimum period). Loki has it.
7. **Service dependency graph** (one hop, and transitive paths). Jaeger has it. Already on the roadmap as a service map.
8. **Zipkin ingest** (v2 JSON). Jaeger accepts it, and many services still send it.
9. **Prometheus remote write 2.0 and native histograms with their own buckets** (see [LIMITATIONS.md](LIMITATIONS.md)).
10. **Grafana data source, and PromQL, LogQL and TraceQL.** The roadmap lists them as "later". Without them, Grafana users
    cannot use Devour's data.
11. **Logins with two roles** (planned for teams, see [USAGE.md](USAGE.md)). Devour has none yet. A production gap.
12. **Longer tests before "production ready".** Tested most on Linux x86-64, with only short live soak runs and never for
    days. On arm64 only the checks from outside run, on macOS only the core, and power cuts are only simulated. Run a
    multi-day soak test (R11, R5) and record the result in [VERIFICATION.md](VERIFICATION.md).
13. **Web interface** (X1–X11). It is specified, not built. It reads the JSON API, which already covers what it needs.
14. **Quiet hours and pauses per destination.** Today quiet hours are the same each UTC day, and a pause is for all
    destinations (the roadmap lists quiet hours for one destination).
15. **New alert rules and `allow_private_addresses` without a restart.** Today both need a restart (roadmap, Alerts).
16. **URL checks over IPv6.** URL checks require IPv4 today.
17. **Certificate revocation** in `certificate` checks. Today they do not check it.
18. **More email authentication** than `AUTH PLAIN` and `AUTH LOGIN`, and retrying only the refused recipient. Today a
    refused recipient makes the whole message retry.
19. **Real senders for Slack, Discord, Teams, Telegram, PagerDuty and public mail servers.** They are tested only against
    simulated servers. Other Sentry SDKs have not been tried.
20. **A real clock at the UTC day rollover** for retention. It was tested only with a simulated clock.
21. **Simulation traces checked against the design model** (R18).
22. **Official OpenTelemetry SDKs compared in every CI run** (see [VERIFICATION.md](VERIFICATION.md)).
23. **Steps in time for `devour count`** (D27), and no more reads of the logs for the newest quarter of a second.
24. **Masking of numeric values** (`intValue`), and masking of secrets without a known name (G7).
25. **Checking a very large body without holding a worker thread** while it is in flight.

Not on the list, by design: clustering, multi-tenancy, session replay, product analytics, cloud cost, on-call schedules, and
SSO ([USAGE.md](USAGE.md), "Not planned").

## Where Devour is ahead (measured only)

- **Speed:** taking in traces (603,000 spans per second, against 9,600 to 164,000 for the others measured).
- **Memory:** lowest peak memory measured while taking in traces (10 MiB).
- **Size:** smallest program measured (7.4 MB).
- **Breadth in one program:** logs, traces, metrics, profiles, errors, uptime checks, alerts and SLOs in one binary, with a
  terminal view and an MCP server.

Devour is behind Jaeger on finding one trace in the CLI, and behind on every item in the to-do list above. Its 49 bytes of
disk for each log are more than they need to be.
