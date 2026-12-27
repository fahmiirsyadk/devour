# Using Devour

Every command has `--help`, and every command that prints data has `--json`. Data lives in `devour-data/` in
the current folder; `--data-dir` chooses another.

## Send data

`devour serve` listens on `127.0.0.1:4318` and `127.0.0.1:4317`. Both take HTTP and gRPC.

| Sender | Setting |
|---|---|
| OpenTelemetry SDKs and Collector | the defaults work on the same machine. The Collector over gRPC needs `tls: { insecure: true }` |
| Prometheus | `remote_write: [{ url: http://127.0.0.1:4318/api/v1/write }]` |
| Alloy, Promtail, Fluent Bit (Loki output) | `url: http://127.0.0.1:4318/loki/api/v1/push` |

To take data from other machines, make a key and listen on another address:

```bash
devour key          # prints a key, and its hash
devour serve --listen 0.0.0.0:4318 --ingest-key-hash <hash>
```

Senders give the key as `Bearer`, or as the password of `Basic`. There is no TLS, so put a proxy in front.

Devour usually needs about 16 MB of memory. When more arrives than the disk can take, `--memory` limits what waits, by
default to 64 MiB, and senders are asked to try again. `devour serve --help` lists all options.

Without Prometheus, Devour can read `/metrics` pages itself. Name them in the settings file (below):

```json
{ "scrape": [{ "name": "node", "url": "http://127.0.0.1:9100/metrics" }], "allow_private_addresses": true }
```

On Linux, `--host-metrics <seconds>` (5 to 300) samples `/proc/stat`, `/proc/meminfo`, `/proc/loadavg`, `/proc/diskstats`, and `/proc/net/dev` directly without `node_exporter`.

To trim noisy traffic before queuing, pass `--drop-logs-below <debug|info|warn|error|fatal>` and/or `--sample-traces <1..=100>` (tail-aware: error spans and spans >= 500 ms are always kept).

## Look at it

| Command | Shows |
|---|---|
| `devour tui` | everything, live, in the terminal. `?` lists the keys |
| `devour services` | requests per second, failures, p50, p95 and p99 of each service |
| `devour service <name>` | one service in detail: its operations, and the databases, queues and services it calls |
| `devour deploys` | when new versions began, and whether they fail more or are slower than the one before |
| `devour logs`, `devour spans` | matching logs or spans. `--trace <id>` shows one trace (`critical_path` in `--json`); `--child <text>` and `--child-error yes` search traces by structure |
| `devour export` | stream one UTC day of logs and/or spans as NDJSON (`--day YYYY-MM-DD`) for DuckDB, Parquet, or S3 |
| `devour patterns` | similar log lines grouped into `<*>` templates, sorted by count |
| `devour metrics` | the last value of every metric. `--name <name> --points yes` shows its points |
| `devour errors` | errors in groups. `--resolve <id>` marks one as fixed, and it shows as `back` if it returns |
| `devour uptime` | checks, alerts and the last incidents |
| `devour slo` | evaluate availability and latency SLOs (`"slos"` in `uptime.json`), remaining error budget, and burn rate |
| `devour web` | read-only HTTP JSON API (`GET /api/{services,service,deploys,errors,patterns,lens,story,logs,spans,series,uptime,status,state,events}`) on `http://127.0.0.1:4319` |

`--since 2h` and `--until` choose a time in most of them, and `--env production` an environment. All can run while `devour serve` does.

To reach the HTTP JSON API from another machine: `ssh -L 4319:127.0.0.1:4319 <server>` (or pass `--api-key-hash <hash>` and `--cors-origin https://your-ui.example` behind a TLS reverse proxy for a custom web frontend). `--threads` sets worker concurrency (1 to 8, default 4). Use `GET /api/status` for a minimal public uptime summary and `GET /api/events?after=<day>/<id>&wait_ms=5000` for live long-poll updates.

## Environments and versions

Devour reads both from the attributes that OpenTelemetry defines. Set them where your application starts:

```bash
export OTEL_RESOURCE_ATTRIBUTES="deployment.environment.name=production,service.version=2.4.1"
```

For Loki and Prometheus, a label such as `env` or `environment` works too. Then:

```bash
devour services --env production
devour deploys --since 7d
```

```
BEGAN                     SERVICE  ENVIRONMENT  VERSION         RESULT
2026-12-24T14:02:11.480Z  shop     production   2.4.0 to 2.4.1  fails more: 6.2% of 1204 requests, before 0.4%
```

In `devour tui`, `v` goes through the environments, and the charts mark each deploy. An alert can have an
`"environment"`, so that tests wake nobody up.

## Checks and alerts

Checks, alerts, scrape targets and destinations for notices are in one settings file:

```bash
devour serve --uptime uptime.json
```

```json
{
  "checks": [
    { "name": "shop", "url": "https://shop.example/health", "every_seconds": 60, "fail_after": 3 },
    { "name": "database", "tcp": "db.example:5432" },
    { "name": "nightly backup", "heartbeat": "backup", "every_seconds": 86400 }
  ],
  "alerts": [
    { "name": "payment errors", "service": "pay", "severity": "error", "at_least": 10 },
    { "name": "slow shop", "service": "shop", "requests": "p95_ms", "above": 500 },
    { "name": "new errors", "errors": "new" }
  ],
  "notify": [
    { "type": "slack", "url": "https://hooks.example/abc" },
    { "type": "telegram", "token": "<from BotFather>", "chat": "-1001234567890" }
  ]
}
```

`devour uptime --help` describes every field. Keep the file private, because it holds secrets.

### Who is told

| `type` | Needs |
|---|---|
| `json`, `slack`, `discord` | `url` of a webhook |
| `teams` | `url` of a workflow that posts a card to a channel |
| `telegram` | `token` of a bot, and `chat` |
| `pagerduty` | `key`, the integration key of a service (Events API v2) |
| `email` | `server` (`host:port`), `from`, `to`, and usually `user` and `password` |

Give a `name` to each if there are two of one type. A destination that fails does not delay the others, and gets what
it missed when it works again. Email is only sent over TLS 1.3, unless you turn that off for a server in a private
network.

### Pause notices

During a deploy, or while you work on a known problem:

```bash
devour uptime --pause "slow shop" --for 2h
devour uptime --pause-all --for 30m
devour uptime --resume-all
```

Everything is still checked and shown. What begins and ends during the pause is never told. What is still wrong when
it ends is told then.

For recurring daily quiet hours (UTC), add `"quiet_hours"` to `uptime.json` (overnight windows wrap across midnight):

```json
{ "quiet_hours": [{ "from": "22:00", "until": "06:00" }] }
```

A heartbeat expects a report whenever a job finishes, for example from cron:

```bash
if backup.sh; then r=backup; else r=backup/fail; fi; curl -fsS -X POST http://127.0.0.1:4318/heartbeat/$r
```

## Keep or delete data

Nothing is deleted unless you ask. `devour serve --retention-days 30` keeps today and the 29 newest days
before it *that hold data*. It counts days with data rather than calendar days, so that a wrong clock cannot
delete everything. If data must be gone after an exact number of calendar days, for example for privacy, this
is not enough on a server that is rarely used.

### Cold archive to S3 / R2

Because Devour writes one self-contained `telemetry-YYYY-MM-DD.db` file per UTC day, closed days (any day before
today) are static and can be archived cheaply to S3 or R2 from cron without stopping `devour serve`:

```bash
yesterday=$(date -u -d yesterday +%F)
rclone copyto "devour-data/telemetry-${yesterday}.db" "s3:my-bucket/devour/telemetry-${yesterday}.db"
```

Passwords, tokens and card numbers that Devour recognizes are overwritten with `*` before they are stored.
Use repeatable `--secret-name <word>` (up to 64 custom names) to mask additional attribute or key suffixes.
`--secrets keep` turns secret masking off.

## AI agents

`devour mcp` lets an agent search errors, logs, traces, metrics and incidents. It only reads, and speaks MCP over
stdio by default or Streamable HTTP (`POST /mcp`) when given `--port`. With Claude Code:

```bash
claude mcp add devour -- /path/to/devour mcp --data-dir /path/to/devour-data
```

Or over HTTP (concurrent across `--threads 1..=8`, default 4, with optional `--api-key-hash`):

```bash
devour mcp --port 4320 --data-dir /path/to/devour-data
```

Logs are written by your applications and can hold text that tries to mislead an agent. Devour warns the agent
about that, but cannot remove it.

## Update

Devour never updates itself. Run `devour update --check yes` to see whether there is a newer version, and `devour update` to
take it. The old program stays beside the new one as `devour.old`. Restart `devour serve` afterwards; what it had accepted is
stored first, and OpenTelemetry exporters send again what they could not deliver meanwhile.

Copy the data folder before an update if you may want to go back: an older version refuses data that a newer one has
stored. A program that you built yourself does not know where releases are, so build it again instead.
