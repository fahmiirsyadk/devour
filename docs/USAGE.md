# Using Devour

`devour guide` shows the whole way from the first start to the first error. Every command has `--help`, and every command that prints data has `--json`. Data lives in `devour-data/` in
the current folder; `--data-dir` chooses another.

## Send data

`devour serve` listens on `127.0.0.1:4318` and `127.0.0.1:4317`. Both take HTTP and gRPC.

| Sender | Setting |
|---|---|
| OpenTelemetry SDKs and Collector | the defaults work on the same machine (`/v1/traces`, `/v1/logs`, `/v1/metrics`, `/v1development/profiles`). The Collector over gRPC needs `tls: { insecure: true }` |
| Prometheus | `remote_write: [{ url: http://127.0.0.1:4318/api/v1/write }]` |
| Alloy, Promtail, Fluent Bit (Loki output) | `url: http://127.0.0.1:4318/loki/api/v1/push` |
| Vector, Fluent Bit, scripts (JSON lines) | `http://127.0.0.1:4318/insert/jsonline?_msg_field=message&_time_field=time&_stream_fields=host` |
| Filebeat, Logstash, Fluentd (Elasticsearch) | the address `http://127.0.0.1:4318/insert/elasticsearch`, with the parameters `_msg_field=message` and `_time_field=@timestamp` |
| rsyslog, syslog-ng, routers | `devour serve --syslog 127.0.0.1:514`, on UDP and TCP |
| Sentry SDKs | the DSN `http://devour@127.0.0.1:4318/1`: errors, logs, traces, metrics, profiles, sessions, feedback, and check-ins as heartbeats. Any number is a project |

To take data from other machines, make a key and listen on another address:

```bash
devour key          # prints a key, and its hash
devour serve --listen 0.0.0.0:4318 --ingest-key-hash <hash>
```

Senders give the key as `Bearer`, as the password of `Basic`, or in the DSN: `http://<key>@<host>:4318/1`. There is no TLS, so put a proxy in front.

Syslog has no key. To take it from other machines, name who may send, and the zone of times without one:

```bash
devour serve --syslog 0.0.0.0:514 --syslog-from 10.0.0.0/8 --syslog-offset 7h
```

A port below 1024 needs root or `CAP_NET_BIND_SERVICE`.

Web pages may send only from the sites that you name. Give them a key of their own, because everybody can read it:

```bash
devour serve --listen 0.0.0.0:4318 --ingest-key-hash <hash> --browser-origin https://shop.example --browser-key-hash <other hash>
```

With the source maps of a page in `devour-data/source-maps/`, its errors show the code of the source.

Devour usually needs about 16 MB of memory. When more arrives than the disk can take, `--memory` limits what waits, by
default to 64 MiB, and senders are asked to try again. `devour serve --help` lists all options.

Without Prometheus, Devour can read `/metrics` pages itself. Name them in the settings file (below):

```json
{ "scrape": [{ "name": "node", "url": "http://127.0.0.1:9100/metrics" }], "allow_private_addresses": true }
```

On Linux, `--host-metrics <seconds>` (5 to 300) samples `/proc/stat`, `/proc/meminfo`, `/proc/loadavg`, `/proc/diskstats`, and `/proc/net/dev` directly without `node_exporter`.

### Check that it arrives

```bash
devour doctor --send
```

It looks at the server, the key, the data folder and the last 15 minutes, and says what to run next if one is not good.
`--send` also sends one log and looks for it. Like your application, it reads `OTEL_EXPORTER_OTLP_ENDPOINT` and
`OTEL_EXPORTER_OTLP_HEADERS`.

### Send less

To trim noisy traffic before queuing, pass `--drop-logs-below <debug|info|warn|error|fatal>` and/or `--sample-traces <1..=100>` (tail-aware: error spans and spans >= 500 ms are always kept).

## Look at it

| Command | Shows |
|---|---|
| `devour tui` | everything, live, in the terminal. `?` lists the keys |
| `devour services` | requests per second, failures, p50, p95 and p99 of each service |
| `devour service <name>` | one service in detail: its operations, and the databases, queues and services it calls |
| `devour deploys` | when new versions began, and whether they fail more or are slower than the one before |
| `devour logs`, `devour spans` | matching logs or spans. `--trace <id>` shows one trace (`critical_path` in `--json`); `--roots yes` keeps one entry for each trace; `--child <text>` and `--child-error yes` search traces by structure. `--where 'status>=400'` compares an attribute, and may repeat |
| `devour export` | stream one UTC day of logs, spans and metrics as NDJSON (`--day YYYY-MM-DD`) for DuckDB, Parquet, or S3 |
| `devour patterns` | similar log lines grouped into `<*>` templates, sorted by count |
| `devour count` | how many logs match, in groups with `--by status,method`, and the sum of a number with `--sum bytes` |
| `devour query` | search, transform and count logs with LogsQL, the language of VictoriaLogs: `devour query '_time:1h error \| stats by (service) count() n'`. [What is supported](LOGSQL.md) |
| `devour metrics` | the last value of every metric. `--name <name> --points yes` shows its points, and `--sum-by route` adds up its series |
| `devour profiles` | functions consuming the most CPU (or another `--type`) from OTLP v1.12 and Sentry profiles, sorted by `self` or `--sort total`, filterable by `--service`, `--env`, `--trace`, `--span`, and `--contains` |
| `devour errors` | errors in groups. `<id>` shows one with its stack trace, and `--resolve <id>` marks it as fixed until it is `back` |
| `devour uptime` | checks, alerts and the last incidents |
| `devour slo` | evaluate availability and latency SLOs (`"slos"` in `uptime.json`), remaining error budget, and burn rate |
| `devour web` | read-only HTTP JSON API (`GET /api/{services,service,map,deploys,errors,patterns,count,query,lens,story,logs,spans,series,profiles,uptime,slo,status,state,events}`) on `http://127.0.0.1:4319` |
| `devour web --dashboard <folder>` | the dashboard in the browser, at the same address. [How to build it](../dashboard/README.md) |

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

Save the file, and it holds within 5 seconds, without a restart. `devour uptime --help` describes every field. Keep the file private, because it holds secrets.

### One alert, many services

An alert keeps an incident for each thing that fails, so a second failure is told while the first still lasts (W15):

| The alert has | One incident for each |
|---|---|
| `requests` | service, and environment if there is one |
| `errors` | service |
| `metric` | series: service, environment and attributes |
| `query` with `stats by (...)`, and `above` or `below` | group |
| `at_least` on logs, `service`, or a query without groups | alert, as one incident |

A notice names the thing: `RESOLVED: failures, shop after 24s`. The `json` webhook has it in `subject`, and its `id` ends in
`#shop`, so that a receiver can tell two incidents of one alert apart. Nothing has to be set for this.

- At most 20 things of one alert have an incident of their own. All others share one, `the others`, which begins and ends once.
- To be told about one service only, give the alert a `"service"`. To have one incident for everything, let the query count without
  `by`: `"query": "severity:error | stats count() n"`.
- What sends nothing for an hour while the rest goes on is ended with `no data for 1h 0m` (W16).

### Updating from 0.2.1 or older

The first start turns `uptime.db` into schema 5, and an older Devour then refuses to open it. To be able to go back, stop Devour and
copy the file first:

```bash
cp devour-data/uptime.db devour-data/uptime.db.before
```

An alert that watches many services or hosts can send more notices than before: one for each that fails, and no longer one for all.
If an alert is firing during the update, its old incident ends with a last `RESOLVED`, and each thing that still fails is told once,
with a time that begins at the update.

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

Inside one entry of `notify` they hold only for it.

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

The `.columns` file beside it only makes `devour count` quicker. It can be left out or deleted.

Passwords, tokens and card numbers that Devour recognizes are overwritten with `*` before they are stored.
Use repeatable `--secret-name <word>` (up to 64 custom names) to mask additional attribute or key suffixes.
`--secrets keep` turns secret masking off.

## AI agents

An agent that can run commands needs no setup: `devour guide` tells it everything, and `--json` gives it data.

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
