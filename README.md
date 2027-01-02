<p align="center">
  <img src="assets/banner.gif" alt="Devour - Logs, traces, metrics and uptime in one small program, in about 16 MB of RAM" width="100%" />
</p>

# Devour

**Single-binary observability and uptime monitoring for Linux and macOS.**

Drop Devour onto any server to collect OpenTelemetry, Prometheus, and Loki telemetry alongside HTTP/TCP/DNS/TLS/heartbeat uptime checks, stored in local SQLite files with **no Docker, no JVM, and no external database**. Runs in **~16 MB RAM** as a single **8.8 MB** binary written in [Blood](https://github.com/anomalyco/blood).

[Website & Docs](https://fahmiirsyadk.github.io/devour/) · [Releases](https://github.com/fahmiirsyadk/devour/releases)

## Quick start

```bash
curl -fsSL https://github.com/fahmiirsyadk/devour/releases/latest/download/install.sh | sh
```

Start the server (listens on `127.0.0.1:4318` HTTP and `127.0.0.1:4317` gRPC):

```bash
devour serve
```

Inspect live logs, traces, metrics, services, and uptime in another terminal:

```bash
devour tui
```

See whether data arrives, and what to do if not:

```bash
devour doctor
```

**Setting it up with an AI agent?** Let it install Devour and run `devour guide`. That is all it needs: how to run it as a service, send data, check that it arrives, and find errors.

<details>
<summary>Or build from source (Linux x86-64, Blood 0.0.30)</summary>

```bash
cd blood
blood pkg fetch
blood build devour.main --release --opt s --strip-blame -o ./devour-bin
```

</details>

## Features

- **Drop-in ingest:** OTLP (HTTP + gRPC, including v1.12 profiles), Prometheus `remote_write`, Loki push, Sentry SDKs of servers and web pages (change only the DSN), `/metrics` scraping, built-in Linux `/proc` host metrics (`--host-metrics`), and ingest filtering (`--drop-logs-below`, tail-aware `--sample-traces`).
- **Fast search & services:** Filter logs, spans, and traces by text, service, environment, level, duration, or attribute; cluster log templates (`devour patterns`), count and add up logs by attribute (`devour count`), inspect trace `critical_path`, view RPS, error rates, p50/p95/p99, grouped errors with their stack trace, and deploy regressions.
- **Uptime & alerts:** HTTP (with redirects), TCP (IPv4/IPv6), DNS, TLS certificate expiry, and cron heartbeats; notify Slack, Discord, Teams, Telegram, PagerDuty, email, or webhooks with manual pauses and recurring UTC `quiet_hours`.
- **Built-in secret masking:** Redacts passwords, tokens, cards, and custom `--secret-name` fields before data hits disk.
- **Multiple interfaces:** Live terminal UI (`devour tui`), scriptable CLI (`--json`), concurrent read-only HTTP JSON API (`devour web`, including `/api/profiles`, `/api/status`, and long-poll `/api/events`), and read-only MCP server (`devour mcp`, 15 tools over stdio or Streamable HTTP) for AI agents.

## Documentation

| Document | Contents |
|---|---|
| [docs/USAGE.md](docs/USAGE.md) | Senders, CLI, HTTP JSON API, uptime checks, alerts, retention, and MCP |
| [docs/BENCHMARKS.md](docs/BENCHMARKS.md) | Throughput, memory, and binary size measurements |
| [docs/VERIFICATION.md](docs/VERIFICATION.md) | Test coverage, deterministic simulations, and external checks |
| [SPEC.md](SPEC.md) | Behavioral specification |
| [ROADMAP.md](ROADMAP.md) | Planned features |

## Contributing & License

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Licensed under [MIT](LICENSE).

## Limitations

Devour is built for single-machine deployments on Linux and macOS (no clustering, PromQL/LogQL, or built-in TLS) and is written in pre-alpha Blood. **HTTPS uptime checks and SMTP notifications currently support TLS 1.3 only** (a healthy TLS 1.2-only site will report as down with `TLS failed (only TLS 1.3 is supported)`). See [docs/LIMITATIONS.md](docs/LIMITATIONS.md) for the limits by design, and [docs/COMPARISON.md](docs/COMPARISON.md) for what is still to do.
