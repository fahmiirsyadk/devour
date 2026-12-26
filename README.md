# Devour

Logs, traces, metrics and uptime checks in one small program.

Devour takes OpenTelemetry, Prometheus and Loki data, stores it in SQLite files on your own machine, and
shows it in the terminal, on the command line, over a read-only HTTP JSON API, or to an AI agent over MCP. It needs no Docker
and no other database. It is written in [Blood](https://github.com/anomalyco/blood).

See [docs/LIMITATIONS.md](docs/LIMITATIONS.md) for current scope and limits.

## Features

- **Takes what you already send:** OTLP over HTTP and gRPC, Prometheus remote write, Loki push, and
  `/metrics` pages that Devour reads itself.
- **Search** logs, spans and whole traces by text, service, level, duration, attribute or time.
- **Services:** requests per second, failures, p50, p95 and p99.
- **Environments and deploys:** keep production apart from tests, and see since which version something fails or is
  slower.
- **Errors in groups:** the same error counts as one, and is marked when it comes back after a fix.
- **Uptime checks:** HTTP, TCP, DNS, certificates, and heartbeats of scheduled jobs.
- **Alerts** on logs, metrics, requests and new errors, sent to Slack, Discord, Teams, Telegram, PagerDuty, email or
  any webhook. Pause them while you work.
- **Secrets are covered** before anything is stored: passwords, tokens and card numbers.
- **Read-only MCP server** with twelve tools for AI agents.

## Quick start

You need Linux on x86-64, with a CPU from about 2013 or later (x86-64-v3, which has AVX2), and [Blood 0.0.23](https://github.com/anomalyco/blood/releases).

```bash
cd blood
blood pkg fetch   # once: gets the packages in package.lock
blood build devour.main --release --opt s --strip-blame -o ./devour-bin
./devour-bin serve
```

Devour now listens on `127.0.0.1:4318` (HTTP) and `127.0.0.1:4317` (gRPC), where OpenTelemetry SDKs send by
default. In another terminal, look at what arrives:

```bash
./devour-bin tui
```

[docs/USAGE.md](docs/USAGE.md) covers other senders, uptime checks, alerts, retention and agents.

## Documentation

| Document | Contents |
|---|---|
| [docs/USAGE.md](docs/USAGE.md) | how to send data, look at it, and be told about problems |
| [docs/LIMITATIONS.md](docs/LIMITATIONS.md) | what does not work yet, or has not been tested |
| [docs/BENCHMARKS.md](docs/BENCHMARKS.md) | speed, memory and size, and how they were measured |
| [docs/VERIFICATION.md](docs/VERIFICATION.md) | which test checks which property |
| [SPEC.md](SPEC.md) | exactly how Devour behaves |
| [ROADMAP.md](ROADMAP.md) | what comes next |

## Contributing

Bug reports, ideas and patches are welcome. Begin with [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). By contributing, you agree that your work is under the same license.
