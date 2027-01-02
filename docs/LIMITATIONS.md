# Limitations

The limits Devour keeps on purpose: from its design, from its upstream dependencies, from what it will not do, and
from what its tests can show. Work that is not done yet is not a limitation; it is in the to-do list of
[COMPARISON.md](COMPARISON.md). IDs refer to [SPEC.md](../SPEC.md). Performance numbers live in
[BENCHMARKS.md](BENCHMARKS.md).

## Design

- **One machine.** No clustering, no checks from several places, and no tenants.
- **Pre-alpha toolchain.** Blood is pre-alpha, can change without compatibility, has known gaps in its ownership
  checker, and its cryptography has not been audited.
- **No TLS in the program.** Devour binds to `127.0.0.1` by default; remote access goes through a TLS reverse proxy or
  an SSH tunnel.
- **TLS 1.3 only for outside checks.** URL checks, destinations, mail servers and certificates use upstream Blood TLS,
  which speaks TLS 1.3 only. A healthy TLS 1.2-only server shows as failed.
- **Bounded sizes.** One stored batch is at most 64 MiB, a limit of `bsqlite`. `serve` refuses `--max-body` over
  67,107,840 bytes, and `--batch` × `--max-body` over 512 MiB.
- **Other senders of logs.** JSON lines, Elasticsearch bulk, Datadog, Splunk HEC and journald take `gzip` (and `zstd`/`deflate` where supported). Syslog supports UDP, TCP and Unix stream sockets, with no TLS or compression.
- **Syslog can lose messages.** It has no answers and no key: what arrives in the last second before a crash, or over UDP while
  storage is behind, is gone. `--syslog-from` believes the sender's address, which UDP can fake.
- **Memory bounds queued telemetry, not the process.** `--memory` (C19) limits what waits. Floods of large bodies can
  take memory above P1 (20 MiB), and checking a very large body occupies its worker thread while in flight.
- **Columns cost more.** `serve` keeps columns (S14) for every log, which take more CPU, memory and disk (see
  [BENCHMARKS.md](BENCHMARKS.md)). They cannot be turned off.
- **Some queries read the logs.** A query the columns cannot answer, such as unfiltered `facets`, or a group by several
  attributes with many values, reads the logs themselves: about half a second for 500,000 logs. So does every query about
  days before yesterday. `devour count` has the same limit for the newest quarter of a second and for days before yesterday.
- **Columns fall behind above about 300,000 logs a second.** Counts stay exact, but are slower until the columns catch up.
- **No inverted full-text index.** Searching for rare text scans the batches in the time range; batches that do not contain the
  literal text or attribute key are skipped before decoding.
- **LogsQL refuses storage details,** such as `value_type`, `_stream_id`, `block_stats`, `blocks_count` and
  `query_stats`. See [LOGSQL.md](LOGSQL.md).
- **A latency SLO cannot tell requests near its limit** (D21): stored counts know a duration only to 12.5%. These count as too
  slow, and `devour slo` says how many they are.
- **Traces of more than 10,000 spans have no critical path** (D19), and the answer says so.
- **Metrics.** Series can only be added up, and percentiles are upper bounds.
- **Secret masking is a safety net** (G7). It misses secrets without a known name or form, and it does not mask numeric
  values.
- **Logs can carry instructions.** Logs can contain untrusted instructions for a model (M8).
- **Checks depend on Devour's own network.** If it is down, every check fails (E6). A heartbeat sent while Devour is down is
  lost; `curl --retry 5 --retry-connrefused` helps.
- **Quiet hours and pauses follow the wall clock.** A forward clock jump ends them early.
- **A stalled write waits.** If writing `uptime.db` hangs, notices wait until the write completes or fails, and the stall is
  reported (L2, U7).
- **An alert follows 200 things, and names 20** (W17). The rest share one incident, `the others`, whose text says how many
  they are. Among more than 200 that fail at once, the text says "at least".
- **A query alert with `above` or `below` on rows without `stats` keeps at most 16 MiB of them** (W14). With more it stays as it
  was, and `serve` says once that it cannot be judged. `at_least` counts without keeping, and has no such limit.
- **`dns` checks** look only at addresses and rely on the system resolver timeout.

- **The dashboard is read-only (B2, X1).** It does not resolve errors, pause checks, acknowledge incidents, or edit alert rules from the browser.
- **Log export uses the clipboard (X21).** Copying visible rows as NDJSON uses the browser clipboard rather than a file download, as the Wasm host exposes no file-download command.
- **The dashboard shows the query of its address to the server that sends its files** (X5). With `devour web --dashboard` that is Devour itself.
- **The dashboard asks again for whole answers.** With new data every second, an open tab costs `devour web` the time of three searches at most, every 2
  seconds. A hidden or paused tab costs nothing.

## Not planned

- Session replay (Sentry replays and attachments are not stored), product analytics, cloud cost, on-call schedules, mobile
  apps and SSO. See [USAGE.md](USAGE.md).

## What the tests can show

- Exhaustive model checking (`acore/uptime_model_tests.blood`) covers one check, one destination, at most 5 observations,
  crashes, lost answers, pauses and failing disk writes (E3). Larger cases use randomized runs.
- Thread schedules are tested with random pauses, not exhaustive lock interleavings (R8).
