# Limitations

What Devour does not do yet, or cannot do because of its single-machine architecture or upstream
dependencies. IDs refer to [SPEC.md](../SPEC.md). Performance numbers live in
[BENCHMARKS.md](BENCHMARKS.md).

## Before you rely on it

- **Blood toolchain maturity.** Blood is pre-alpha, can change without compatibility, has known gaps in its
  ownership checker, and its cryptography has not been audited.
- **Tested most on Linux x86-64,** and never for days without a stop (only short live soak runs). On
  arm64 only the checks from outside run, and on macOS only the core. Power cuts are only simulated.
- **One machine.** No clustering, and no checks from several places.
- **No TLS and no logins.** Devour binds to `127.0.0.1` by default; put a TLS reverse proxy or SSH
  tunnel in front for remote access.
- **Notification services simulated.** Real senders verified end-to-end are OpenTelemetry Collector,
  Prometheus `v3.17.0` (`remote_write`), and Grafana Alloy `v1.23.0` (`loki.write`). Slack, Discord,
  Teams, Telegram, PagerDuty and public mail servers are tested only against simulated servers.

## Receiving and storing

- Native Prometheus histograms and remote write 2.0 are not accepted.
- One stored batch is at most 64 MiB, a limit of `bsqlite`. `serve` refuses `--max-body` over
  67,107,840 bytes, and `--batch` × `--max-body` over 512 MiB.
- Memory can exceed P1 (20 MiB) under floods of large bodies because `--memory` (C19) bounds queued
  and arriving telemetry, not the whole process.
- Checking and compressing a very large body occupies its worker thread while in flight.
- Secret masking (G7) is a safety net, not a guarantee: it misses secrets without a known name or
  form (custom names can be added with `--secret-name`) and does not mask numeric values (`intValue`).
- Retention at a UTC day rollover was tested only with a simulated clock.

## Searching and viewing

- No PromQL, LogQL or TraceQL, no Grafana data source, no custom dashboards, and no service map.
- No inverted full-text index: searching for rare text scans batches in the time range (Protobuf
  batches that do not contain the literal substring or attribute key are skipped before decoding).
- Metrics: series are not aggregated across labels, only the last hour is plotted, percentiles are
  upper bounds, exponential histograms have no percentiles, and exemplars are stored but not shown.
- MCP: logs can contain untrusted instructions for a model (M8).

## Checks and alerts

- URL checks, destinations, mail servers and certificates require TLS 1.3 (upstream Blood TLS
  limitation), and URL checks require IPv4. A healthy server without them shows as failed.
- `dns` checks look only at addresses and rely on the system resolver timeout. `certificate` does not
  check revocation.
- If Devour's own network is down, every check fails (E6).
- If writing `uptime.db` hangs, notices wait until the write completes or fails, and the stall is
  reported (L2, U7).
- A heartbeat sent while Devour is down is lost (`curl --retry 5 --retry-connrefused` helps).
- Quiet hours are the same each UTC day, and neither they nor pauses can be set for one destination.
  Pauses follow the wall clock, so a forward clock jump ends them early.
- Email supports only `AUTH PLAIN`. If a server refuses one recipient, the whole message is retried.
- Alerts cannot compare two metrics or use histogram percentiles. Rules are loaded once at startup.

## Testing

- Exhaustive model checking (`acore/uptime_model_tests.blood`) covers one check, one destination, at
  most 5 observations, and a non-failing disk; larger cases and disk failures use randomized runs.
- Simulation traces are not checked against the design model (R18), and thread schedules are tested
  with random pauses rather than exhaustive lock interleavings.
- Official OpenTelemetry SDKs are not compared in every CI run (see [VERIFICATION.md](VERIFICATION.md)).
