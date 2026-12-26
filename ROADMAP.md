# Roadmap

What comes next, in order. Nothing here is a promise. A feature enters [SPEC.md](SPEC.md) before its code is
written.

## 1. Finding the cause

- **Log patterns:** similar logs count as one, with their number, and new patterns stand out.
- **The critical path** of a trace: the spans that decide how long it took.
- **Search traces by structure,** such as a `checkout` span with a failed query below it.
- **Metrics grouped** by attribute, and exemplars that lead to a trace.

## 2. A daily overview

- **Dashboards** in the terminal, kept as files.
- **Service level objectives** with the remaining error budget, and alerts when it burns fast.
- **Alerts on anomalies,** compared with the same hour and weekday.
- **Hosts and containers:** CPU, memory and disk.
- **Rules for incoming data:** drop and sample.

## 3. For a team

- Logins with two roles, a new browser view, status pages, and MCP tools for everything new.

## Later

- Prometheus, Loki and Tempo query APIs for Grafana, import of its dashboards and alert rules, and a service
  map.

## Not planned

Session replay, product analytics, cloud cost, on-call schedules, mobile apps, profiling and SSO.
