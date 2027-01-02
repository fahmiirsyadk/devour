# Devour specification

Status: draft 0.1. This document is written before the code. In this project, "correct" means "does
what this specification says", so a change of behavior starts here ([AGENTS.md](AGENTS.md), R1).

Every property has an ID, and a test names the ID that it checks.

| Prefix | Topic | Prefix | Topic |
|---|---|---|---|
| A | assumptions | M | MCP |
| B | HTTP JSON API | N | notices |
| C | configuration | P | performance limits |
| D | reading data | Q | ingest queue |
| E | events in the environment | R | retention |
| F | target workload | S | storage |
| G | covering secrets | T | terminal view |
| H | ingest servers | U | uptime checks |
| I | invariants | V | releases and updates |
| K | error groups | W | alerts |
| L | liveness | J | help and setting up |
| X | dashboard | | |

R1 to R8 here are about retention. The working rules in AGENTS.md also use R1 to R20.

## 1. What Devour is

One program for light observability and uptime monitoring, written in Blood (`blood/`). It:

- takes traces, logs, metrics and profiles over **OTLP/HTTP** (port 4318) and **OTLP/gRPC** (port 4317),
  metrics from Prometheus remote write, logs from Loki clients, and errors, logs and traces from Sentry
  SDKs. What is stored is always OTLP;
- stores them in **SQLite, one file for each UTC day**;
- checks uptime itself: HTTP, TCP, DNS, certificates, and heartbeats of scheduled jobs;
- is read from the **terminal** first, from the command line with `--json`, by agents over a
  read-only MCP server, and over a read-only HTTP JSON API;
- needs no Docker, no external database, and little CPU and memory.

Not goals of version 1: several organizations, SSO, session replay, Kubernetes, and checks from
several regions.

## 2. Architecture

| Package | Contents | I/O |
|---|---|---|
| `acore` | queue, incidents, error groups, alerts, validation of settings, retention | **No** |
| `aingest` | OTLP servers over HTTP and gRPC, Prometheus, Loki, Sentry, covering secrets | Yes |
| `astore` | SQLite for each day, readers, error groups | Yes |
| `awatch` | network checks, webhooks, scraping of `/metrics` | Yes |
| `devour` | the program: commands, views, wiring | Yes |

The dashboard (X1) is not one of them: it is a workspace of its own in `dashboard/`, and runs in the browser.

Every decision, such as when an incident opens or what retention deletes, is made in `acore`. The
other packages only translate between the outside world and the core.

## 3. Assumptions

The properties hold only while these are true.

- **A1** The clock that orders observations does not go backwards while the process lives. Wall time is
  used only for the names of partitions.
- **A2** `fsync` on the local disk is honest: after it succeeds, data survives a crash or a power cut.
- **A3** An OTLP exporter sends again after 429 or 503, as the OTLP specification says.
- **A4** SQLite in WAL mode behaves as documented.
- **A5** One Devour process writes to a data folder. A lock file enforces it.
- **A6** The OTLP exporter in the application has a bounded queue and does not block, as the batch
  exporters of the OpenTelemetry SDKs do by default.

## 4. Uptime and incidents

Each check is `Unknown`, `Healthy`, `Suspect{n}` or `Down{since, k}`.

- **I1** A check has at most one open incident. There is no second `Down` while it is open.
- **I2** Each `Recovered` closes the open incident and names its `down_since`. There is no `Recovered`
  without a `Down` before it.
- **I3** `Down` comes at exactly the `fail_threshold`-th failure in a row: not earlier, never missed.
- **I4** `Recovered` comes at exactly the `recover_threshold`-th success in a row while `Down`.
- **I5** An observation older than the last one is refused and changes nothing.

So the notices of one check always alternate `Down, Recovered, Down, …`, beginning with `Down`.

### Checks (`devour serve --uptime <file>`)

A check has exactly one of `url`, `tcp`, `dns`, `certificate` or `heartbeat`.

- **U1** A `url` check is a `GET` that follows up to 5 redirects (`301`, `302`, `303`, `307`, `308`) within the
  same timeout, with U3 on every hop, unless `expect_status` is the redirect itself.
  - It is `Up` when the final status is `expect_status`, or 200 to 399 without it. Anything else is `Failed`,
    with a reason that holds no URL (U6). Only the head of each answer is read.
  - Only TLS 1.3 and IPv4 are supported. A healthy server without them shows as failed, and the reason says so.
- **U2** Checks are independent: a slow one delays no other, and none has two attempts at once. The schedule
  follows the monotonic clock, and missed turns are not made up. Observations carry wall time, never earlier
  than the one before (A1, I5), so a clock jump changes how long an incident looks, not when a notice is sent.
- **U3** Private, loopback and link-local addresses are refused unless `allow_private_addresses` is
  `true`. What is checked is the address that is really contacted, not the name.
- **U4** Stored for each check: its last state, its incidents, and exact counts for each UTC hour (succeeded,
  failed, response time), but not single observations. Counts and closed incidents are deleted after 400 days, and
  closed incidents beyond the newest 100,000 before that.
  They live in `uptime.db`, which retention does not touch (R4).
- **U5** Uptime is computed only from observations that exist. Time without any shows as unknown. Percentages
  are rounded down, so 100% means that nothing failed.
- **U6** URLs, addresses, tokens and passwords from the settings are never stored or printed, only the names of
  checks and destinations.
- **U7** A failure to write `uptime.db` stops neither checks nor notices: memory is the reference. What could
  not be written is tried again at the next observation, and writing twice changes nothing.
- **U8** A `tcp` check (`host:port`) is `Up` when a connection opens in time. Nothing is sent. All
  addresses of the name are tried in turn, IPv4 and IPv6, and share the time equally.
- **U9** A `dns` check is `Up` when the resolver of this machine, with `/etc/hosts` and its cache, gives at
  least one address, and `expect_address` is among them if it is set. U3 does not apply.
- **U10** A `certificate` check (`host` or `host:port`, port 443 by default) is `Up` when the TLS
  handshake succeeds, the chain and the name are valid, and the certificate is valid for `days_left`
  more days (default 14). The TLS 1.3 limit of U1 applies.
- **U11** A `heartbeat` check waits for a job to send `POST /heartbeat/<id>` each time it finishes, and is then
  `Up`. It is `Failed` on `POST /heartbeat/<id>/fail`, or when `every_seconds + grace_seconds` pass without a
  report, and again after every further `every_seconds`. So the counts of U4 count turns, not attempts.
- **U12** The deadline of a heartbeat follows the monotonic clock (E2). After a restart it goes on from the last
  stored observation. Before the first report, and when the deadline passed while Devour was not running, it
  waits for one more full turn instead of failing.
- **U14** The settings file is looked at every second. Once it changed, stayed the same for a second and is valid, its
  checks, alerts, scrapes and destinations hold (L8), as after a restart (E5, W4, U12). A wrong or missing file is
  reported once and changes nothing. `allow_private_addresses` changes only with a restart.
- **U13** A report is answered with 200 when accepted, 404 when no heartbeat has that `id`, and 429 when too
  many are waiting. Accepted does not mean stored: reports of about the last second are lost if the process is
  killed.

### Alerts

An alert is a rule in the same settings file (`alerts`) that looks at stored data. Its evaluations go into the
same state machine as a check, one for each thing that it judges (W15), so I1 to I5 hold for each of them, and U7,
N1 to N4 and E5 hold for alerts too.

- **W1** A log rule counts logs that match (`service`, `severity` or worse, `contains`) and were *received* in
  the last `within_seconds` by the server's clock, to the second. It is violated at `at_least` or more.
- **W2** A metric rule looks at every series of one `metric` (the whole name) and `service`, with the value that
  T11 draws: the rate per second for a growing sum, the average for a histogram or summary, else the value
  itself. A series is violated when it is over `above` or under `below`; each is judged on its own (W15). It keeps
  its last value for `within_seconds`.
- **W12** With `percentile` (such as 95), the value of a histogram is the upper bound (D10) of that percentile of what
  came between its last two points. Beyond the last bucket it is the largest value, or else the last bound.
- **W13** With `divided_by`, the values of all series of `metric` are added up and divided by those of that other
  metric, for each service and environment. One without series of `metric` is 0; without the other metric, or at
  zero, nothing is known (W3).
- **W3** Unknown is not good. A metric without a value in `within_seconds`, or a partition that cannot be read,
  leaves the alert as it is. With `alert_without_data`, a metric of which every series is silent is a violation of the
  whole rule. Zero logs is a known count once the server has run for one `within_seconds`; until then a firing log
  alert is not closed. A damaged batch is skipped and reported.
- **W4** After a restart the window is read again from the partitions, so logs from before it still count.
- **W5** Each batch is read once for all rules. When reading falls behind, that is reported, and no rule is
  found good until it has caught up. A log rule can still be found violated.
- **W6** Memory is bounded: at most 3,601 counters for a log rule and 1,000 series for a metric rule.
  Further series are not evaluated, and that is reported once.
- **W7** A notice holds the name of the rule, the count or value, the limit, and for a metric the service
  and attributes of the series. The text of a log is never sent.
- **W8** Alerts and checks are kept apart in `uptime.db` (since schema 2; older files are upgraded), in the
  views, and in notices (`alert` and `resolved` instead of `down` and `recovered`). An alert has no uptime
  percentage. Since schema 5 an incident is stored with what it is about (W15), which the views and notices show as
  `subject`. An older program refuses such a file (S6).
- **W9** A request rule (`requests`) judges the requests of a service in the last `within_seconds`, from notes
  only (S12): `p50_ms`, `p95_ms`, `p99_ms` (upper bounds, D12), `failed_percent` or `per_second`, with `above`
  or `below`.
  - Without `service`, each is judged on its own (W15), at most 200.
  - One with fewer than `at_least` requests (default 10) is not judged. With nothing to judge, W3 applies.
  - `per_second` ignores `at_least`: no requests is a known zero after one `within_seconds`, so `below` needs a
    `service`, and with `above` a service without requests is fine.
  - Time is precise to a sixtieth of the window, at least one second.
- **W10** An error rule (`errors: "new"`) is violated by a service while an error group (K1) of it was first seen, or
  came back after it was resolved, within `within_seconds`. The notice names the kind of error and the
  service, not the message (W7). Ignored groups do not count. A second new error in the same service in that time
  belongs to the same incident.
- **W11** `environment` limits an alert of any kind to data of one environment (D14).
- **W14** A query rule (`query`) runs a LogsQL query (Y1–Y14) over the last `within_seconds` (using columns where
  they tell it, Y9, with a 2-second time limit and bounded 16 MiB memory). The query is parsed when settings are
  loaded (C12); invalid syntax is refused. With `above` or `below`, every numeric value in the result rows (from
  `field` if named, else the first numeric field of each row) is judged against the limit and `alert_without_data`
  (W2, W3), for each group of the last `stats` on its own (W15). With `at_least`, the number of result rows is judged
  as a count (W1): rows are counted and not kept, so any number of logs fits in the memory, and when time runs out, as
  many as were found are enough to violate the rule, if more logs can only add rows. Otherwise, when the query fails,
  times out, needs more memory, or cannot read a partition, the result is unknown (W3), and that is reported once until
  it works again.
- **W15** An alert that judges several things has one incident for each, its *subject*: a service (W9, W10; W13, with its
  environment if there is one), a series (W2, W12: service, environment if there is one, and attributes) or a group of a
  query (W14: the fields in `by` of the last `stats`, without `_msg` (W7) and `_time`, and only when no later pipe
  changes them). I1 to I5 hold for each. A rule that is one count, or names its `service` in W9, has one incident and no
  subject. A subject has at most 200 characters; a longer one is cut and ends with a hash of the whole. If two things have
  the same subject, the worse one counts.
- **W16** Something without a value keeps its incident (W3). After an hour without one, in which the same rule had a
  value for something else, the incident is closed, and the notice says that data is missing. When the whole rule is
  silent, nothing is closed and that time does not count. For W10, `per_second` with `above`, and W14 with `above`,
  a thing that a finished look does not find is fine, as zero logs are in W3.
- **W17** At most 200 failing things of one rule are followed, and at most 20 have an incident of their own, the worst
  first. The others share one, which says how many they were when it opened. When one of the 20 closes, the next gets its
  own.

### Error groups (`devour errors`)

- **K1** `serve` groups failed spans and logs of level error or worse by service, environment (D14), source
  (span or log), kind and message.
  - The kind is `exception.type` of the first `exception` event, else the attribute `exception.type` or
    `error.type`, else the name of the span.
  - The message is `exception.message`, else the status message, else the text of the log.
- **K2** Messages are compared by their first line, at most 300 characters. Words that hold a digit or `@`, and
  quoted text, count as equal; codes such as `E1001` or `ORA-942` stay different. An application can choose the
  group itself with the attribute `devour.fingerprint`.
- **K3** Each batch is counted exactly once, also after `kill -9`: counts and position are stored in one
  transaction in `errors.db`. The same error in one trace in one batch counts once. A batch stored late, on the
  day before the newest one, is counted too. Batches without a note (S11) and damaged ones are skipped. The
  first start begins with the last 24 hours.
- **K4** A group keeps counts for each hour (30 days), when it was first and last received, its last trace, and
  its first message, with secrets covered (G1). There are at most 5,000 groups; those not seen for longest go
  first, and any not seen for 90 days.
- **K5** A group is `new` when first seen in the time shown, `open`, `resolved`, `back` when received again
  after it was resolved, or `ignored`. `devour errors --resolve`, `--ignore` and `--reopen <id>`, and keys in
  the terminal (T26), change that for a whole entry (K7) or not at all, and a power cut does not undo it (A2).
  Only this and `devour uptime --pause` (N8) write to the data folder beside `serve`.
- **K6** Grouping delays neither receiving nor storing. A new error shows at most 5 seconds after it is
  stored, as long as reading keeps up. A failure is reported once and tried again.
- **K7** An error that was passed on, to another service or a log, is one entry where it began, with the others
  in `passed_on`. The count is that of where it began.
  - That needs the same environment and pattern (K2), and a last trace in which the other failed in a span
    below, or in the same span while the first is a log.
  - Without that, or without time to look (100 ms between two pictures, 700 ms for an answer), they stay apart.

- **K8** One group in detail also has its last event: the span or log as D2 reads it, with its stack trace. It
  is looked for in the batches received when the group was last seen (K4), for at most 1 second, so nothing more
  is stored for it. Once those are deleted (R1), or when time ran out, the answer says so.
- **K9** When the data folder has a folder `source-maps`, frames of `<name>.js` in the stack trace of a last event
  (K8) are shown by `<name>.js.map` from there or from below: file, line, name of the function and line of
  code as in the source. What is stored does not change. A map that is missing, damaged or over 64 MiB leaves
  the frame as it is.

### Notices

- **N1** Every `Down` and `Recovered` is sent to each destination, in order for one check, *at least once*: it
  counts as sent only after the destination accepts it, so it can arrive twice. The `id` is the same for a
  repeat, and for the `Down` and `Recovered` of one incident. It also holds the subject (W15), if there is one, so
  two that begin in the same moment stay apart.
- **N2** A failed notice is tried again after 1 second, doubling up to 60 seconds, also after a restart. It is
  dropped and reported when it is older than 24 hours and has been tried for an hour since the start.
- **N3** At most 1,000 notices wait for each destination. Beyond that the oldest is dropped and reported.
- **N4** Names and reasons are text from outside, so they cannot mention anyone (`@everyone`) in Slack, Discord
  or Telegram, format a message, or add a header or a recipient to an email.
- **N5** Destinations are independent: one that fails or hangs does not delay another. A notice that waits for a
  destination that is no longer in the settings is dropped at the start.
- **N6** Destinations (C18): `json`, `slack`, `discord` and `teams` are a `POST` to a URL. `telegram` sends a
  message with a bot. `pagerduty` triggers and resolves one incident of its Events API v2, joined by the `id`.
  All of these are accepted with a 2xx answer.
- **N7** `email` is sent over SMTP, always inside TLS 1.3 unless `tls` is `off`: from the first byte
  (`implicit`, the default on port 465), or with `STARTTLS` (`starttls`, the default elsewhere). If the server
  does not offer that, or sends anything between its answer and the handshake, nothing is sent. It is accepted
  with `250`, and only when every recipient was taken. A login uses `AUTH PLAIN`, or `AUTH LOGIN` where only that
  is offered.
- **N8** `devour uptime --pause <name> --for <time>` holds back the notices about one check or alert, and
  `--pause-all` about everything; the rest goes on. An incident that begins and ends meanwhile is never told,
  also after a restart. One that began before the pause, or is still open when it ends, is told then, within 2
  seconds, in order.
- **N9** A pause lasts 1 minute to 30 days by the wall clock, survives a restart, and takes effect within 2
  seconds; a notice that is already being sent still goes out. It does not hold when the clock goes back to
  before it began (E2). `--resume` and `--resume-all` end it. `devour uptime`, the terminal and MCP say what is
  paused and until when.
- **N10** Quiet hours (`"quiet_hours": [{"from": "HH:MM", "until": "HH:MM"}]` in `uptime.json`, up to 16) hold
  back all notices in that time of each UTC day, as N8 does. They may pass midnight (`22:00` to `06:00`). Equal
  or invalid times are refused at the start. In a destination of `notify` they hold only for it.

## 5. Ingest and storage

- **I6** Memory for ingest is bounded. When the queue is full, `ingest.overflow` decides (Q1 to Q4). No
  buffer grows without a limit.
- **I7** 200 is answered only after a batch is in the queue. That batch is not lost once the writer has synced
  it (A2). At risk between the two are the queue and one writer batch. The writer never waits for a full batch.
- **I8** Counts of requests, errors and latency are exact for all stored spans. Raw spans are not sampled by
  default; when `--sample-traces` (H20) is enabled, error spans and spans >= 500 ms are always kept.

The policy for a full queue (`ingest.overflow`) is `reject`, the default, where a new batch gets 429 and
the exporter sends it again, or `drop_oldest`, where the oldest batch is dropped and counted.

- **Q1** The queue never holds more than its capacity.
- **Q2** `reject`: accepted data is never dropped, a refused batch is not stored in part, and the order is
  FIFO.
- **Q3** `drop_oldest`: the newest batch is always accepted, what is dropped is always the oldest, and the
  rest stays FIFO.
- **Q4** Counts are exact in both: accepted = taken + dropped + waiting.
- **Q5** The queue is also full when its bytes reach their limit (C19). What the writer has taken counts until
  it is durable, and is at most half of the limit, except for a single batch. So `drop_oldest` can always make
  room for the newest batch. An empty queue accepts any batch.

### Storage

- **S1** One writer batch, up to `batch_max` batches from the queue, is one transaction in one partition:
  all of it is stored or none.
- **S2** A batch counts as stored only after `COMMIT` with WAL and `synchronous=FULL` (A2).
- **S3** Batches are stored in the order of the queue.
- **S4** A failed write is tried again with the same batch, after 100 ms, doubling up to 5 seconds, and nothing
  new is taken before it is stored. A repeat never duplicates data, even if a commit that was reported as failed
  was stored: each row is unique for its process and number, and the ID of the process comes from the operating
  system (E1).
- **S5** The partition is the UTC day on which the first batch of a writer batch was received. A writer batch
  that crosses midnight is not split (S1).
- **S6** A partition with an unknown schema version is refused and not changed.
- **S7** Compression never changes data: what comes out is what went in, byte for byte. Content that would not
  get shorter is stored as it is. A repeat (S4) writes the same bytes. The writer compresses while the queue is
  short; when it falls behind, the server threads do.
- **S8** Schema 1 holds the kind of signal, the encoding and the decompressed body, with `encoding` 1
  (Protobuf) or 2 (JSON). Schema 2 adds 3 (Protobuf) and 4 (JSON), whose body is raw DEFLATE (RFC 1951). A
  partition of version 1 is upgraded in one transaction, without changing its rows.
- **S9** Schema 3 adds `trace_filter`: for each batch of traces or logs a Bloom filter of its trace IDs, written
  in the same transaction (S1).
  - It never misses a trace, so a search finds exactly what a full read finds. A batch with an empty filter, or
    without one, is read.
  - A body with more than 65,536 changes of trace gets an empty one, which bounds memory (H3).
  - Versions 1 and 2 are upgraded in one transaction. The filter and its hash are part of the file format.
- **S10** Schema 4: metric batches also have a row in `trace_filter`, with an empty filter, so that batches of
  one kind are found without reading the others. A partition of version 3 gets the missing rows in one
  transaction when it is written again, and can be read before that.
  - Going back through one kind looks up one batch, then twice as many at once each time, at most 256, and none twice.
- **S11** Schema 5 adds `batch_note`: one row for each batch, written in the same transaction (S1) and never
  changed.
  - It holds when the batch was received, its highest level (a failed span counts as 17), its longest span, and
    counts for each service (S12).
  - A search skips batches that cannot match by their note, and finds exactly what a full read finds. Batches
    without a note are always read, and one with more than 256 services, or a name over 256 bytes, is never
    skipped by service.
- **S12** The counts in one note are exact: logs for each level, spans, failed spans, *requests*, failed
  requests, and how long both took. A request is a span of kind server or consumer, or one without a parent.
  Durations go into buckets at most 12.5% wide, so a percentile is an upper bound. The note is part of the file
  format.
- **S13** Schema 6: a note counts each environment and version of a service (D14) apart, and its first byte
  tells which form it has. Partitions of version 5 are upgraded in one transaction; their old notes stay, and
  never skip a batch because of an environment. The limits of S11 hold for each name, and for services,
  environments and versions together.
- **S14** Beside a partition, `serve` keeps `telemetry-<day>.columns`: the logs of stored batches once more, by column, so
  that counts (D26) need not read them. It is made only from what is stored (S2), by a task of its own, never while a
  request waits for it.
  - It can always be left out: whatever it lacks, or whatever of it is damaged, is counted from the batches, with the
    same result.
  - It is written without `fsync`. When it cannot be written, for example on a full disk, only counting is slower, and it is
    tried again after 60 seconds.
- **S15** The file is a list of segments. A segment holds whole batches in a row, 65,536 logs at most, and begins with a header
  that names its batches and columns. Each column's data block is stored compressed with raw DEFLATE (level 1) when that
  makes it shorter, and as-is otherwise (S7). The header and each column's uncompressed data have a checksum, and the header
  is written last.
  - While logs come, a small segment is written every 250 ms, once there are 1,024 new ones. After 32,768 logs, and at the
    end of the program, one segment takes the place of the small ones, at the same place in the file. Who reads them just
    then sees a wrong checksum, and counts from the batches.
  - It names the last of its batches by process and number (S4). If the partition has another one there, the file belongs to
    other data and is not used.
- **S16** An attribute has a column in a segment if it has at most 255 different values of at most 256 bytes there, or only
  whole numbers, or at most 255 templates: `/product/7700` is a template and the number 7700. The text of a log is kept as
  templates too, and each log's timestamp (`_time`) as a whole-number column of nanoseconds. At most 32 attributes have a
  column, and at most 24 columns of numbers are kept.
  - Groups by one attribute kept as templates are counted as numbers, while they span at most 131,072 in a segment. Several of them, or
    their sums, and what a header does not tell, are counted from the batches.
- **S17** Making it holds one segment in memory. It covers today and the day before; older days stay as they are. Whoever reads
  keeps at most 128 KiB of headers for each open day, and reads the others again when they are needed (D5). Batches without
  columns are counted at most 32 at a time and 1 MiB of them, on several threads.
- **S18** Before a partition is closed, at midnight and at the end of the program, its log is moved into the file. So a closed
  day is whole in its `.db`, also while others have it open. When a reader is in the way for longer than a second, the log
  stays beside it, and nothing is lost.

- **S19** For queries (Y9) a header also has the first and last time of the logs of each batch, the one number and name of each
  severity, and up to 64 names of fields that the columns do not tell: attributes of the resource, and those within a map. A
  field that has such a name, or may have one that did not fit, is read from the batches.

### Retention (`devour serve --retention-days`, `--retention-mb`)

- **R1** Only partitions entirely older than the window are deleted.
- **R2** The partition of today is never deleted (`retention_days` is at least 1).
- **R3** A partition with a date in the future is never deleted.
- **R4** A file whose name is not that of a partition is never deleted, and neither is a folder. Only the name
  decides. A day is its partition file, its columns (S14), and SQLite's own files beside it (`-wal`, `-shm`,
  `-journal`).
- **R5** `retention_days` counts days that hold data: today and the `retention_days` − 1 newest partitions
  before it are kept, and R1 follows. So a wrong clock (E2) deletes at most one day for each new day that begins
  to fill, and data of a server that is rarely used can stay longer. With a value of 1, R5 protects nothing.
- **R6** Without `--retention-days` and without `--retention-mb`, nothing is deleted, and `serve` says so at the start.
- **R7** The writer task deletes, between two transactions, so a partition in use is never deleted. The files
  beside a partition are deleted and synced first, so stopping halfway leaves no log that could mix with a new
  partition, and the rest goes at the next chance, like a `-shm` file that a reader left behind.
- **R8** A failed deletion stops neither storing nor the deletion of other days. It is reported, and tried
  again after 60 seconds at the earliest.
- **R9** `--retention-mb <MiB>` (at least 1, at most 104,857,600) limits the total bytes on disk of day
  partitions (each day's files as in R4). When their sum exceeds the limit, whole partitions strictly before
  `today` are deleted, oldest first, until the remaining total is at most the limit or no partition before
  `today` remains. Today (R2), future days (R3), and non-partition files (R4) are never deleted. When combined
  with `--retention-days`, days expired by `--retention-days` are removed first, and `--retention-mb` applies
  only to the remaining total.
- **R10** With `--retention-mb`, the writer task checks disk usage at the start, when the UTC day changes, and
  at most once every 60 seconds while writing. Failed deletions follow R8.

### Ingest servers

- **H1** `POST /v1/traces`, `/v1/logs`, `/v1/metrics`, `/v1development/profiles` (and `/v1/profiles`). Another path is 404, another method 405.
- **H2** `application/x-protobuf` and `application/json`; anything else is 415. A body may be `gzip`;
  another compression is 415. The answer has the encoding of the request.
- **H3** 200 only for a body that matches the OTLP schema entirely: structure, and the type of every known
  field. Unknown fields are skipped. Otherwise 400, and nothing is stored. The range of numbers in JSON and the
  length of trace IDs are not checked. Checking allocates nothing for each message.
- **H4** A body is limited by C7, before and after decompression. Beyond that it is 413.
- **H5** With an ingest key, a request without the right `Authorization: Bearer <key>` gets 401 before its
  body is read. Only the SHA-256 of the key is stored. Listening on an address other than loopback without
  a key is refused at the start.
- **H6** Every wait for a client is limited (C9): for the head, including an idle connection, for the body
  (408), and for a client that does not read its answer. The connection is then closed.
- **H7** The number of connections is limited by C8. Others wait in the kernel.
- **H8** A full queue (`reject`) is 429 and shutting down is 503, both with `Retry-After`. Delivery is *at least
  once*: if the connection breaks after a batch was accepted and before the answer arrives, the exporter sends
  it again and it is stored twice. A request cancelled before that stores nothing.
- **H18** Bodies that are still arriving share a limit (C19). One that would go beyond it gets the answer of a
  full queue (H8), also in the middle, and nothing of it is stored. The first 16 KiB of a body over HTTP/1.1 do
  not count, so small requests get through. What a request held is free again once it is answered or its
  connection ends.
- **H9** Several server threads share one socket and the limit on connections. A connection stays on one thread,
  so its requests enter the queue in order (S3). SIGTERM stops all threads with the same deadline (E4). If one
  thread fails, all stop.
- **H10** `POST /heartbeat/<id>` and `/heartbeat/<id>/fail` (U11) obey H4 to H6. The body is ignored. Other
  methods are 405, so that a crawler cannot send a false report.
- **H11** OTLP over gRPC, without TLS (h2c), on the same addresses as HTTP/1.1, and stored the same. Only
  `Export` of `TraceService`, `LogsService`, `MetricsService` and `ProfilesService` (`v1development`) is answered. Messages may use `gzip`. H3, H4,
  H5, H7, H8 and G1 hold.
  - A wrong body is `INVALID_ARGUMENT`, one too large `RESOURCE_EXHAUSTED`, a wrong key `UNAUTHENTICATED`,
    another service `UNIMPLEMENTED`.
  - Too slow is `DEADLINE_EXCEEDED`, and a full queue or shutting down `UNAVAILABLE`. Exporters repeat only
    these two.
- **H12** A gRPC connection carries at most 16 requests at once and holds at most 2 × C7. The oldest request may
  always go on; the others wait through HTTP/2 flow control. A body that is not complete within C9 of its
  request becoming the oldest is too slow (H11).
  - A connection without requests is closed with `GOAWAY` after C9, or after 5 minutes if it has carried a valid
    one. Shutting down (E4) also uses `GOAWAY`.
- **H13** Prometheus remote write 1.0 at `POST /api/v1/write`: Protobuf with Snappy, answered with 204. Version
  2.0 is 415.
  - Each sample becomes an OTLP metric point: `__name__` is the name, `job` is `service.name`, `instance` is
    `service.instance.id`, and other labels are attributes.
  - Names that end in `_total`, `_count`, `_sum` or `_bucket` are growing sums, others gauges. A stale marker is
    a point without a value (D8). Exemplars and metadata are skipped.
  - A native histogram with an exponential schema (-4 to 8) becomes an exponential histogram. One with other
    buckets and series without a name are not stored. The other samples are, and the answer is 400 with the
    number that were not.
- **H14** Loki push at `POST /loki/api/v1/push`: JSON, or Protobuf with Snappy, answered with 204.
  - Each line becomes an OTLP log with the same text and time, stream labels its resource attributes, and
    structured metadata its attributes. A valid `trace_id` in the metadata is its trace.
  - `service.name` is the first of `service_name`, `service`, `app`, `application`, `name`,
    `app_kubernetes_io_name`, `container`, `container_name`, `component`, `workload` and `job`, else
    `unknown_service`.
  - The level is the metadata or label `level`, `detected_level` or `severity`, then `level=` or `"level":` in
    the line, else empty.
- **H15** H13 and H14 obey the same limits: the body, its decompressed form and the result are each at most
  C7, else 413 and nothing is stored. The key may be sent as `Bearer` or as the password of `Basic`.
  Secrets are covered after the conversion (G1).
- **H16** `serve` reads the `/metrics` page of each target in `scrape` (C16), in the Prometheus text format, and
  stores it as H13 does.
  - `job` is the name of the target and `instance` its host and port; such labels on the page become
    `exported_job` and `exported_instance`. Labels from the settings are added to every point.
  - The type is that of `# TYPE`: `counter`, and `_bucket`, `_count` and `_sum` of histograms and summaries, are
    growing sums. Without a type the name decides (H13).
  - The time is the one on the page, or that of the request.
- **H17** Each scrape also stores `up` (1 or 0) and `scrape_duration_seconds`. A page that cannot be read
  entirely, is larger than C7, or comes too late has failed, and nothing of it is stored. Failure and recovery
  are reported once, without the URL (U6). Missed turns are not made up (U2), and one stuck target holds up no
  other. A scrape that meets a full queue is lost and reported.
- **H19** With `--host-metrics <seconds>` (5 to 300, off by default), `serve` reads `/proc/stat`,
  `/proc/meminfo`, `/proc/loadavg`, `/proc/diskstats` and `/proc/net/dev`, and stores under service `host`:
  `host_cpu_utilization_ratio`, `host_memory_used_bytes`, `host_memory_total_bytes`, `host_load1`,
  `host_disk_read_bytes_total`, `host_disk_write_bytes_total`, `host_network_receive_bytes_total` and
  `host_network_transmit_bytes_total`.
- **H21** Sentry SDKs send to `POST /api/<project>/envelope/`, with the DSN `http://<key>@<host>:<port>/<project>`
  and any number as project. The key (H5) is `sentry_key` in `X-Sentry-Auth` or the query. The body may be `gzip`
  or `br`. H4, H6, H8, H15 and H18 hold.
  - An `event`, or an entry of a `log` item, is a log. A `transaction`, or an entry of a `span` item, is spans.
  - Items of H22 to H26 over 1 MiB are 413. Replays and attachments are not stored.
- **H25** `service.name` of Sentry data is the tag or attribute `service`, else the part of `release` before `@`, else
  `project-<project>`. The rest of `release` is the version. Old SDKs send one event to `/api/<project>/store/`.
- **H22** Of an event, the newest exception is `exception.type` and `exception.message`. `exception.stacktrace` has
  all of them, else the first thread, the newest call first. A frame that is not of the application ends with
  `[library]`.
  - Tags, `extra`, `user` and the last 30 breadcrumbs are attributes. A `fingerprint` without `{{ default }}` is
    the group (K2). Local variables, headers, cookies and bodies are not stored.
- **H26** A span of Sentry failed when its status is `internal_error`, `unknown_error`, `error`, `unavailable`,
  `deadline_exceeded` or `data_loss`, unless it is a server that answered below 500. It makes no error group (K1),
  because the SDK sends the error itself.
- **H23** Other items of Sentry: a `check_in` that is `ok` or `error` reports for the heartbeat (U11) named by its
  `monitor_slug`. An ended `session`, and `sessions`, count in the sum `sentry.sessions` by `status`. A
  `feedback` or `user_report` is a log with the event name `feedback`.
- **H27** Entries of a `trace_metric` item with one name and the same attributes are one point over at least 5
  seconds: a growing sum, a last value, or an exponential histogram. Attributes that the SDK adds are left out,
  because they would make new series. More than 1,000 series in an item are 413.
- **H24** Web pages may send OTLP over HTTP and to Sentry's addresses from the sites of `--browser-origin` (C20), which
  the answers allow (CORS). Without an ingest key, any other `Origin` is 403, so that no page can write to a
  Devour on the same computer.
- **H28** `--browser-key-hash` is a second key for those sites only. Everybody can read it in the page, so it is not
  taken for heartbeats, check-ins, Prometheus and Loki.
- **H20** `--drop-logs-below <severity>` (`debug`, `info`, `warn`, `error`, `fatal`) drops log batches whose
  highest level is below it. `--sample-traces <1..=100>` (default 100) keeps that percentage of the trace
  batches, chosen deterministically, and every batch with an error span or a span >= 500 ms. What is dropped is
  answered with 200 and never queued.
- **H29** OTLP Profiles (`v1.12`, `v1development`): `POST /v1development/profiles` (and `/v1/profiles`) over
  HTTP/1.1 (`application/x-protobuf` and `application/json`, `gzip` or plain) and
  `/opentelemetry.proto.collector.profiles.v1development.ProfilesService/Export` over gRPC. Bodies are
  validated against the `ExportProfilesServiceRequest` / `ProfilesDictionary` schema (H3), secret-masked in
  place (G1), indexed by `Link.trace_id` in `trace_filter` (S9) and by service, environment and version in
  `batch_note` (S11), and stored as signal 4 alongside traces, logs and metrics.
- **H30** Sentry `profile` and `profile_chunk` envelope items (up to C7) are converted into OTLP v1.12
  profiles with service, environment and version as in H25, and `Link(trace_id, span_id)` when attached to
  a transaction. Sample weights use positive nanosecond deltas between consecutive samples on the same thread
  (`cpu` / `nanoseconds`), or `1` per sample (`samples` / `count`) when timestamps are absent. At most
  10,000 frames, 10,000 stacks and 50,000 samples are read from one item.
- **H31** JSON lines at `POST /insert/jsonline`: one object on each line, and each a log.
  - The names of nested objects are joined with `.`. An array is kept as its text, and `null` and empty text are left out.
  - The time is read from `_time` (RFC 3339, or Unix time in seconds to nanoseconds). Without one, or with `0`, it is now.
  - A line that is not an object, or whose time is unclear, is skipped. The answer is 200 with `skipped` and the first reason,
    or 400 when no line could be read.
- **H32** Query parameters, or the headers in brackets, say what the fields mean, each a list with commas:
  `_msg_field` (`VL-Msg-Field`), `_time_field` (`VL-Time-Field`), `_stream_fields` (`VL-Stream-Fields`), `ignore_fields`
  (`VL-Ignore-Fields`), `decolorize_fields` (`VL-Decolorize-Fields`), `extra_fields` (`VL-Extra-Fields`, `name=value`) and
  `preserve_json_keys` (`VL-Preserve-JSON-Keys`).
  - The fields of the stream become attributes of the resource, the others attributes of the log. Without `_stream_fields` a
    field `_stream` names them.
  - Another parameter is 400, as is `debug` or a tenant other than 0: neither is there.
- **H33** Elasticsearch bulk at `POST /insert/elasticsearch/_bulk`, with H32. Each `create` or `index` has its own status in the
  answer: 201, or 400 with the reason. Another command is 400 for all, and nothing is stored.
- **H35** Journald at `POST /insert/journald` and `POST /upload`, in the systemd Journal Export Format (`KEY=VALUE\n`,
  binary `KEY\n` followed by 8-byte little-endian length, bytes and `\n`, entries separated by a blank line), with
  `gzip` or plain, H5 auth, and H32 field overrides. By default `MESSAGE` is `_msg`, `__REALTIME_TIMESTAMP`
  (microseconds) is `_time`, `PRIORITY` (0–7) sets `severity`, and `_SYSTEMD_UNIT` / `SYSLOG_IDENTIFIER` / `_HOSTNAME`
  identify the service and stream.
- **H36** Datadog logs at `POST /insert/datadog/api/v2/logs`, `/api/v2/logs`, and `/v1/input` (and `/v1/input/<key>`),
  taking a JSON array of log objects or JSON lines, with `gzip` or plain, H5 auth (`Authorization: Bearer <key>` or
  `DD-API-KEY: <key>`), and H32 overrides. By default `message` / `msg` is `_msg`, `timestamp` / `date` is `_time`, and
  `status` sets `level` when `level` is absent.
- **H37** Splunk HEC at `POST /services/collector/event`, `/services/collector`, and
  `/insert/splunk/services/collector/event`, taking one or more JSON event objects (`time`, `host`, `source`,
  `sourcetype`, `index`, `event`, `fields`), with `gzip` or plain, H5 auth (`Authorization: Splunk <key>` or
  `Authorization: Bearer <key>`), and H32 overrides. Answers `200 {"text":"Success","code":0}`.
  - An event without `event`, or whose time is unclear, is skipped. The answer then also has `skipped` and the `first` reason,
    as in H31, or is 400 when no event could be read.
- **H38** Zipkin v2 traces at `POST /api/v2/spans` and `POST /insert/zipkin/api/v2/spans`, taking a JSON array of
  Zipkin v2 span objects (`traceId`, `id`, `parentId`, `name`, `kind`, `timestamp`, `duration`, `localEndpoint`,
  `remoteEndpoint`, `tags`, `annotations`), with `gzip` or plain, H5 auth, H4 body limit, G1 masking, and H20 trace
  sampling. 64-bit `traceId` values are left-padded with zeros to 128 bits, microsecond times are converted to
  nanoseconds, `tags.error` marks status error, and `remoteEndpoint` maps to `peer.service`/`server.address`.
  Answers `202 Accepted`.
  - A span whose `traceId` or `id` is not hexadecimal is skipped. The answer then has `skipped` and the `first` reason, or is
    400 when no span could be read.
  - What shippers ask first is answered as by Elasticsearch 8.9: `GET /insert/elasticsearch`, `_license`, and `{}` for
    `_ilm/policy`, `_index_template`, `_ingest`, `_nodes`, `_rollup` and `logstash`.
- **H34** `--syslog` (C21) listens for syslog on UDP and TCP, and `--syslog-unix <path>` listens on a local Unix-domain
  stream socket (mode `0660`, removed on clean exit): RFC 3164 and 5424, CEF and `@cee:`, read as in Y13. On TCP and Unix
  stream sockets a message ends at a line break or has its length in front (RFC 6587), and has at most 256 KiB.
  - Over UDP a datagram is one message with all its line breaks (RFC 5426), so a stack trace stays whole.
  - `hostname`, `app_name`, `proc_id` and the device of CEF are the stream. `message` is the text, and `timestamp` the time.
  - Messages are gathered for at most a second, then stored as one batch. Syslog has no answer: what is lost while the queue
    is full or in a crash is not sent again. On TCP the sender waits instead.
- **H35** Of a log from H31, H33 or H34, `service.name` is the first of `service.name`, `service_name`, `service`, `app`, `application`,
  `app_name`, `kubernetes.container.name` and `container_name`, else `unknown_service`.
  - The level is `level`, `log.level`, `detected_level` or `severity`, else as in H14. The numbers 10 to 60 of pino are levels too.
    `status` is one only from Datadog (H36): elsewhere it is mostly that of an HTTP answer, or of an order.
  - A valid `trace_id` or `trace.id` is its trace, and `span_id` or `span.id` its span. H4 to H8, G1 and `gzip` hold as elsewhere, and any
    media type is taken.

C19 sets the most memory that ingest uses for telemetry, and `serve` prints it at the start. Three bodies (C7) for each
server thread, two for the writer and 16 KiB for each connection are set aside. The queue (Q5) and arriving bodies (H18)
share the rest, the latter at most half of it.

### Covering secrets

- **G1** Before data enters the queue, what is recognized as a secret is overwritten with `*` in place, in
  logs, spans and metrics. The original never reaches the disk. This is on unless `--secrets keep`.
- **G2** Text and bytes in an attribute whose name ends with a secret word are covered whole, also when nested:
  password, passwd, pwd, passphrase, secret, token, api key, access key, secret key, private key, authorization,
  cookie, credential, cvv, cvc, ssn, and up to 64 more with `--secret-name <word>` (3 to 64 ASCII letters or
  digits; refused with `--secrets keep`). Case, `_`, `-` and `.` make no difference.
- **G3** In other text these are covered: the value after such a name (`password=…`, `"token":"…"`,
  `?api_key=…`), after `Bearer` and `Basic`, a password in a URL (`https://user:…@`), tokens with a known
  prefix (AWS, GitHub, GitLab, Slack, Stripe, Google, npm, `sk-…`), JWTs, PEM private keys, and card
  numbers that pass Luhn. The prefix of a token and the last four digits of a card stay visible.
- **G4** Nothing but the covered bytes changes: the body still matches the schema (H3), and lengths, IDs,
  times and numbers stay. Covering twice is the same as once.
- **G5** Protobuf and JSON with the same content are covered in the same places. An escape in JSON can become
  several `*`. Bytes are overwritten with zeros, except a `/` written as `\/` in base64, which has no other form
  of the same length.
- **G6** Its extra memory is temporary and at most twice the body, if the whole body is short secrets.
  Without secrets it is close to none.
- **G7** This is a safety net, not a guarantee. It misses secrets without a known name or form, numbers
  (`intValue`), fields outside the schema, and data stored before it existed. It sometimes covers ordinary
  text.

### Reading data

- **D1** Reading never changes data, and works while `serve` writes, also for several readers. A locked
  file is waited for up to 1 second. Only stored batches are read (S2). A partition with an unknown schema
  is refused (S6).
- **D2** What is shown is what was sent, except for covered secrets (G1): times in nanoseconds, IDs,
  numbers and text are neither rounded nor cut. Protobuf and JSON with the same content give the same
  result. A field that was not sent shows empty.
  - A span also has its `events` and `links`, when there are any. The first `exception` event is not among them,
    because its attributes are those of the span (T21).
- **D3** The result is the `--limit` matches that were received last, ordered by the time of their source.
  A cut result always says so, and also when the last batch was received. Damaged batches are skipped and
  counted, and make the exit code 1.
- **D4** Text from outside cannot control the terminal: control characters and marks that reverse the
  direction of text are written as escapes. `--json` follows the rules of JSON.
- **D5** Memory for reading is bounded: one batch at a time, and the requested result.
- **D6** A day that retention deletes during a read is skipped and is not an error. The result can hold part
  of that day.
- **D7** `devour metrics` shows the last value of every series that reported in the hour before the newest
  metric batch, or since `--since`. A series is one service, environment, metric name, type and set of attributes, in any order. With
  `--points yes` it shows single points, by the rules of D3.
- **D8** Values are shown as they were sent (D2). A point that its sender marked as having no value shows
  empty, not zero.
- **D9** A rate per second is computed only from two stored points in a row of one series, when the sum is
  cumulative, its start is the same and it did not fall; or from one point when the sum is a delta. Otherwise it
  is empty, so a restart never shows as a spike.
- **D10** A histogram, also an exponential one with at most 2,000 buckets, shows its count, average, smallest and
  largest value, and the upper bounds of the buckets that hold p50, p95 and p99.
  - A point with exemplars names the last one that has a trace: its value, trace and span.
- **D11** `--since` and `--until` choose by when data was *received*, as a duration (`15m`, `2h`, `7d`) or a
  UTC time (`2026-12-24T07:00`). The limits are found by bisection, so data outside is not read. If the
  clock ever went backwards, a limit can be off.
- **D12** `devour services` shows each service that sent anything in that time (default: the last 15 minutes):
  requests per second, the part that failed, p50, p95 and p99, logs and error logs, its newest version and its
  environments, counted together unless `--env` chooses one. It uses only notes (S11, S12), and says so when a
  batch has no complete one.
- **D13** The lens divides a time range into 180 columns and counts the requests in each by duration, from notes
  only (S12). One sentence compares a marked part with the rest:
  - first the service with the largest part failed (at least 3 requests, 1%, and twice the usual) and its most
    common failure;
  - then the one whose p95 slowed most (at least 1.5 times the usual);
  - or that nothing differs. Fewer than 10 requests on either side count as chance.
- **D14** The environment of data is the first of the resource attributes `deployment.environment.name`,
  `deployment.environment`, `deployment_environment_name`, `deployment_environment`, `environment` and `env`.
  - A metric without one has that of the label of its point with one of the last four names.
  - The version is `service.version` or `service_version`.
  - `--env <name>` keeps only data of that environment, in `logs`, `spans`, `metrics`, `services`, `errors` and
    `deploys`; an empty name is data without one. Other spellings are other environments.
  - `devour services` says when older notes know no environment (S13).
- **D15** `devour deploys` shows when a new version of a service began to send in an environment, by when it was
  *received*, for the last 24 hours or another time.
  - A version is deployed when it first sends in that range after another one did, or again after 5 minutes
    without data while another was deployed. Two versions side by side are one deploy.
  - Compared with the requests of the one before, it *fails more* with at least 3 failed requests, 1%, and twice
    the part, and is *slower* with a p95 of at least 1.5 times. With fewer than 10 requests of either it is too
    early to tell.
  - Data without a version is left out. The newest 1,000 deploys are kept.
- **D16** `devour service <name>` shows one service in detail, for the last 15 minutes or another time, from the
  spans themselves.
  - Its *operations* are its requests (S12) by the name of the span, with its `http.route` when the name does
    not contain it.
  - Its *calls* are spans of the kind client or producer, and those that name a database. A call goes to a
    database (`db.system.name`, `db.system`), a queue (`messaging.system`), or a service (`service.peer.name`,
    `peer.service`, `rpc.service`, the server address, or the host of the URL), else it has the name of the
    span.
  - Each has its requests per second, the part that failed, p50, p95, p99 (S12), and its part of the time of its
    list, the largest first. Calls at the same time can add up to more than the request.
  - At most 500 operations and 500 calls are kept apart, and the rest is counted together.
  - Batches are read from the newest back. When time runs out (T4, M6), the numbers are exact for what was read,
    and the result says from when.
- **D17** Whoever goes through the batches of a day reads each note (S11) and each filter (S9) at most once,
  however many batches fit. Opening a day reads only the ends of its tables, and keeps at most 2,000 KiB of its
  pages in memory.
- **D18** `devour patterns` (also `GET /api/patterns` and MCP `list_log_patterns`) groups similar logs of a
  service: numbers, durations, hex, UUIDs, IPv4 addresses and quoted text in the first line (at most 200 bytes)
  become `<*>`. At most 500 patterns are counted, the most frequent first, and the rest in `other_count`. Each
  has its newest sample, highest level, and first and last time.
- **D19** One trace (`devour spans --trace <id> --json`, `GET /api/spans?trace=<id>`, or MCP `get_trace`) comes
  with its `critical_path`: the spans that determined how long the root span took, each with its blocking
  `self_ns` and `share`. Their `self_ns` add up to the duration of the root span.
  - It is made of all spans of the trace that are stored in the asked time, also those that `--limit` or another filter
    leaves out. At most `--limit` of its spans are shown, those with the most time first, and `critical_path_rest` has the
    number (`spans`) and the `self_ns` of the others.
  - A trace of more than 10,000 spans, or one for which the time runs out (B4, M6), has no `critical_path`, and
    `critical_path_left_out` says why.
- **D20** `devour export --day <YYYY-MM-DD> [--signal logs|spans|metrics|all] [--service <name>] [--env <name>]` writes
  one UTC day to stdout as NDJSON, the oldest batch first, one batch at a time (D5), also while `serve` writes
  (D1). With `--signal all`, each line has `"signal":"log"`, `"span"` or `"metric"`. Unreadable batches are
  skipped, counted on stderr, and make the exit code 1.
- **D21** A Service Level Objective (`"slos"` in `uptime.json`, up to 32) has a `service`, `target_percent`
  (more than 0, less than 100), `window_days` (1 to 30, default 30), and optionally `environment` and
  `latency_ms` (>= 1; availability without it).
  - `devour slo --uptime <file> [--json]` computes `good`, `total`, `sli_percent`, `budget_remaining_percent`
    and `burn_rate` from notes (S12). It exits with code 3 when a budget is used up (`budget_remaining_percent <
    0`).
  - With `latency_ms`, notes know a duration only by its bucket (S12), at most 12.5% wide. Requests in the bucket that holds
    `latency_ms` are `unclear`: they count as not good, and the text says between which times they took. So no request over
    the limit is ever good.
- **D23** `devour metrics --sum-by <attributes>` (`sum_by` over HTTP and MCP, `a` in the terminal) adds up the series
  of one metric, service and environment with the same values of these attributes, or all for an empty text.
  - Gauges add values, and growing sums rates (D9), each the last one of 5 minutes. A delta counts evenly over
    its time. Histograms add counts, so percentiles stay upper bounds.
- **D22** `devour spans --child <text>` keeps only spans with a descendant in the same trace, up to 64 levels
  below, whose name or service contains the text. `--child-error yes` keeps only those with a failed descendant.
  Both can be combined with any other filter.
  - The limit counts the spans that have such a descendant (D3), however many others came after them. A descendant counts
    when it was received in the asked time.
  - Of one trace the newest 100,000 spans are looked at. If it has more, `more` is `true`.
- **D24** `devour profiles` shows the functions using the most CPU (or another `sample_type` chosen with
  `--type`) in the time range (default: the last hour, or `--since`/`--until`/`--day`), filtered by
  `--service`, `--env`, `--trace`, `--span`, `--type`, and `--contains`.
  - `--span <id>` (16 hexadecimal digits) keeps only samples whose `ProfileLink.span_id` matches.
  - For each sample, its weight is the sum of positive `values`, or the count of `timestamps_unix_nano` when
    `values` is empty.
  - The leaf function of the stack (first location, first inlined line) gets the weight in `self` (flat).
    Every distinct function anywhere in the stack gets the weight at most once in `total` (cumulative), so
    recursion is never double-counted.
  - Time units (`nanoseconds`, `microseconds`, `milliseconds`, `seconds`) are normalized to `nanoseconds` when
    mixed. Otherwise profiles with a unit different from the first matching profile are skipped unless `--type`
    chooses one.
  - Ordered by `self` descending, then `total` descending, then name ascending (`--sort total` sorts by `total`
    descending). At most 2,000 distinct functions are kept apart in memory; overflow is counted in `other_self`
    and `other_count` (P2, D5).
  - With `--tree yes` (`tree=yes` over HTTP `/api/profiles`), the JSON also includes `tree` (a preorder array of call-tree
    nodes rooted at callers down to leaves, each with `name`, `file`, `line`, optional `parent` index `< node index`,
    `self`, and `total`) and `tree_dropped` (count of dropped samples or pruned nodes). At most 2,000 nodes are tracked
    (stack depth capped at 128), and at most 1,000 nodes are returned, ordered heaviest-first per parent while preserving
    ancestors. Invariants: `self <= total <= overall total`, `parent < index`, and when `tree_dropped == 0`, each node's
    `total` equals `self` plus the sum of its children's `total`, and the sum of root `total`s equals overall `total` (for
    non-empty stacks).
- **D25** `--where` compares an attribute of a log or span with `=`, `!=`, `>=`, `<=`, `>` or `<`, and may be given up to
  8 times: all must hold.
  - `=` and `!=` compare text, and `!=` also keeps those without the attribute. The others compare numbers, also
    those that were sent as text, and leave out what is no number. A value to compare with that is no number is
    refused.
- **D26** `devour count` (also `GET /api/count` and MCP `count_logs`) counts the logs that fit the filters of
  `devour logs`, by default of the last hour.
  - `--by` names up to 4 attributes, or `service`, `environment`, `version` and `severity` of the log itself. Each
    combination of values is a group, the largest first. A missing attribute is `null`, not empty text.
  - `--sum` adds up one attribute: `numbers` (how many logs had a number), `sum`, `min`, `max` and `avg`. Whole
    numbers are added exactly while they fit in 64 bits.
  - The 500 largest groups can be shown, and `group_count` says how many there are. At least 65,536 are counted, with values
    of at most 256 bytes. All other logs are in `other_count`, so the counts always add up to `total`.
  - Batches are read from the newest back. When time runs out (B4, M6), the counts are exact from `since_ms` on.
  - Counts come from columns (S14) and notes (S12) where these are enough, and else from the batches, of which only what is
    asked for is read and checked. So a batch that was damaged later is not always noticed.
- **D27** With `--every <duration>` (`every` over HTTP and MCP) each group of D26 also has `counts`, and with `--sum` its
  `sums`, one for each step of that length.
  - Steps begin at multiples of the duration since 1970, so a chart does not shift when it is read again. `from_ms` is the
    beginning of the first one, and `every_ms` the length.
  - A log is in the step in which it was *received* (D11), so the steps of a group add up to its count. They come from the columns (S14) as
    in D26, cut where a step begins.
  - At most 240 steps. More are refused, and the message names the shortest duration that fits.
- **D28** `devour map` (also `GET /api/map`) builds the service dependency graph (`caller -> callee`) from stored spans
  received in the time window (default last 15 minutes; `--since`, `--until`, `--service`, `--env`, `--data-dir`, `--json`).
  - Within each trace, every span whose `parent_id` matches a span from another service records a call
    `parent.service -> child.service` with its duration and error status (`status == 2`).
  - A `CLIENT` span (`kind == 3`) that has no child span from another service and carries
    `service.peer.name`, `peer.service`, `db.system.name`, `db.system` or `server.address` records an external edge
    `span.service -> target` (`external: true`). The first of these that is not empty is the target.
  - Each edge aggregates `calls`, `errors`, `p50_ms`, and `p95_ms` (upper bounds via `took_at_most`). At most 200,000 spans,
    16 MiB of their IDs and names, and 512 edges are kept in memory. If one more came, `truncated` is `true`.
  - Zipkin can give both halves of a call one ID (`shared`). A span that is not `CLIENT` and has the ID of a `CLIENT` span of
    another service was called by that one, whatever its `parent_id` says, and this is one call.
  - The newest spans are kept. Of several with the ID of a parent, one of the service of the span itself comes first (then
    there is no call), then one that is not `CLIENT`, then the one that was read first. Of more than 16, the first 16 count.
  - Edges are ordered by `calls` descending, then `from` and `to` ascending. With `--service <name>`, only edges where
    `from == name` or `to == name` are returned.

- **D29** `devour spans --roots yes` (`roots=yes` over HTTP, `roots_only` over MCP) keeps only spans without a `parent_id`: one for
  each trace, unless its sender lost it. It goes with every other filter.

### Queries (`devour query`)

- **Y1** `devour query '<query>'` reads logs with LogsQL, the language of VictoriaLogs: a filter, then pipes. What is supported
  means the same as in VictoriaLogs 1.57.0, except for what [docs/LOGSQL.md](docs/LOGSQL.md) names. Anything else is refused with its name, never ignored or guessed.
- **Y2** Fields have the names that VictoriaLogs gives to OpenTelemetry logs: `_msg`, `_time`, `trace_id`, `span_id`,
  `event_name`, `severity_number`, `severity_text`, `scope.name`, `scope.version`, and the attributes of the resource and the
  log by their own names. A missing field is empty text.
- **Y3** `service`, `environment`, `version` and `severity` are those of D26, unless the log has such an attribute itself.
- **Y4** `_time` is the time of the log (D11 is when it was received). Times without a zone are UTC. `--since` and `--until`
  choose by receipt as elsewhere, and bound what is read. A filter `_time` skips what was received more than an hour before it
  begins, so a log whose sender's clock is further ahead can be missed.
- **Y5** Filters: words, phrases, prefixes, parts, exact values, lists, any case, sequences, regular expressions, comparisons,
  ranges of numbers, text, lengths, IPv4 and IPv6 addresses, patterns such as `<N>` and `<UUID>`, comparisons of two fields, times, days and hours, and streams, joined
  with `and`, `or`, `not` and brackets.
- **Y6** A regular expression takes time in proportion to its size times the text, whatever it is. Its program has at most
  2,000 steps.
- **Y7** The answer is one JSON object for each row (NDJSON), with empty fields left out. Without `sort` the order is that of
  reading: the newest batch first.
- **Y8** What a query holds at once (rows to sort, groups, values) is at most 64 MiB, or 16 MiB over HTTP and MCP. One that needs more is refused, and the
  message names the pipe. Over HTTP and MCP (`GET /api/query`, `query_logs`) the answer has `rows`, `more`, and `stopped_early`
  with the time `since_ms` from which it holds. No part of an answer is shown as if it were all (D3, X7).

- **Y9** A query is answered from the columns (S14) where these tell it, with the same rows. That is so for `stats`, `uniq`,
  `top` and `field_values` when their fields have few values or are numbers, and the filter fits the columns.
  - When a query changes logs before it counts them (Y10), only the fields that it needs are made again from the columns.
  - A pattern that no template tells is tried on the text that the columns give back.
  - For `sort` with `limit` by a whole number, the columns first tell which values can be among the first.
  - Batches with logs on both sides of a limit of `_time`, or of a step of it, are read themselves.
  - A query for rows uses the columns to leave out batches without a match, and reads the others.

- **Y10** Pipes that change each log: `extract`, `extract_regexp`, `format`, `math`, `replace`, `replace_regexp`, `unpack_json`,
  `unpack_logfmt`, `unpack_words`, `split`, `unroll`, `pack_json`, `pack_logfmt`, `collapse_nums`, `decolorize`, `coalesce`,
  `hash`, `json_array_len`, `json_array_concat` and `time_add`, where LogsQL has it with `if (...)`.
  - What cannot be taken apart, such as text that is no JSON, gives empty fields and never an error.
  - `now()` is the time at which the query began. `rand()` is a hash of that time, the time of the log and its message.

- **Y11** A query inside another one (`in(...)`, `contains_any(...)`, `contains_all(...)`, `join`, `union`) is answered first, within
  the same `--since` and `--until`. When it does not finish in time, the whole query is refused.
- **Y12** `stream_context` finds the logs before and after each match in the same stream, within one hour or `time_window`. It takes
  at most 100 streams and 1,000 matches in each. It looks close to the matches first, and further away only for those that still
  need logs.
- **Y13** `running_stats`, `total_stats`, `facets`, `generate_sequence` (at most 10,000,000), `set_stream_fields`, `unpack_syslog`
  and `sample` are as in LogsQL. `sample` chooses by a hash of `_time` (or all fields when `_time` is absent), so the same query gives the same rows.
- **Y14** `options(...)` takes `global_filter` and `time_offset`. `concurrency`, `parallel_readers` and `allow_partial_response` change
  nothing. What is about storage details is refused: `block_stats`, `blocks_count`, `query_stats`, `value_type` and `_stream_id`.
- **Y15** `devour query --follow` (or `-f`) tails newly stored log batches that match a streaming LogsQL query
  (filters and row-by-row pipes: `fields`, `delete`, `copy`, `rename`, `filter`, `drop_empty_fields`, `len`,
  `extract`, `extract_regexp`, `format`, `math`, `replace`, `replace_regexp`, `collapse_nums`, `unpack_*`,
  `pack_*`, `unroll`). Queries that aggregate or reorder rows (such as `stats`, `sort`, `top`, `uniq`, `limit`,
  `stream_context`, or subqueries), and combining `--follow` with `--day`, `--until`, or `--limit`, are refused
  with exit code 2. With `--since`, existing matching rows since then are printed first; without it, tailing
  begins from newly arriving batches. It polls every 250 ms, crosses UTC day boundaries, skips unreadable
  batches, and exits cleanly with code 0 on `SIGINT` or `SIGTERM`.

## 6. What "accurate" means

- Times come from the source, not from when data was received. That is stored separately.
- Counts are exact. Latency percentiles state their error (S12, D10).
- Every view says up to when it has data.
- Uptime counts only observations that happened. Gaps are "unknown", never "up".

## 7. Interfaces

- Every command that prints data has `--json`.
- Output is plain when it is not a terminal, or with `TERM=dumb`, `NO_COLOR` (not empty),
  `FORCE_COLOR=0`, `CI`, `CLAUDECODE` or `DEVOUR_PLAIN`. Nothing moves with `NO_MOTION`, `REDUCE_MOTION`, or
  under 40 columns.

### Help and setting up (`devour help`, `devour guide`, `devour doctor`)

For people and agents who have only the program, without its website.

- **J1** `devour <command> --help`, `devour <command> -h` and `devour help <command>` say the same for every command, end
  with code 0 and do nothing else. `--help` and `-h` alone are `help`, and `--version` is `version`.
- **J2** A command that reads data and finds no data folder does not say that there is no data. It names the full path
  and `--data-dir`, ends with code 1, and stdout stays empty. MCP tools answer it as in M7. A folder without
  data is not an error.
- **J3** `devour guide` prints one text of at most 6 KiB: how to run Devour as a service, send data, check that it arrives,
  find an error and be told of new ones. Every command, option and field in it exists.
- **J4** `devour doctor` looks at the server, the key, the data folder and what came in the last 15 minutes, in this order.
  For each it says what it found, and what to run next if that is not good. The code is 0 only if all are good. It
  changes nothing.
- **J5** It finds the server and the key as OpenTelemetry SDKs do: in `OTEL_EXPORTER_OTLP_ENDPOINT` and
  `OTEL_EXPORTER_OTLP_HEADERS`, and else at `http://127.0.0.1:4318`. It never shows the key.
- **J6** With `--send` it also sends one log of the service `devour-doctor` and looks for it in the data folder. This proves
  that the server stores there.

### Terminal (`devour tui`)

- **T1** It reads from `--data-dir` while `serve` writes (D1), and writes only marks on errors (T26). Several
  may run.
- **T2** Views: logs, spans, metrics, uptime, services (D12), errors (K5) and profiles (T27). Logs and spans show the 500
  matches received last, newest at the bottom, and say when there are older ones. An entry can be opened whole,
  and from there its trace. Where not all names fit, only the open view has its name, the others their number.
- **T3** New data shows within 1 second of being stored (P6) while the bottom row is selected. When the user
  moves up, the selected row stays in place. The screen updates up to 10 times a second, less often when
  reading is expensive.
- **T4** Keys are answered within 1 second, also while searching much data: a search stops after 700 ms
  between two batches, and the screen says that not everything was searched.
- **T5** Text from outside cannot control the terminal (D4), leave its row, or imitate the head or foot of
  the screen.
- **T6** The terminal is restored after `q`, Ctrl-C, SIGTERM or a crash. Closing it ends the program.
- **T7** A failure to read shows on screen and is tried again. A folder that does not exist counts as empty.
- **T8** Without a terminal, or with `TERM=dumb`, `CI`, `CLAUDECODE` or `DEVOUR_PLAIN`, it draws nothing and
  points to `devour logs`. `NO_COLOR` removes color; errors are still marked with letters.
- **T9** A screen under 40 × 8 shows one sentence, and returns to normal when it grows.
- **T10** At the start the mouth of Devour moves for at most 2 seconds. Data is read meanwhile, and any key
  skips it and still counts. It also shows while there is no data. With `NO_MOTION` or `REDUCE_MOTION` it
  does not move and does not delay.
- **T11** The metrics view shows every series (D7) with its last value and a small chart of the last hour. A
  series opens as a large live chart. It draws the value of a gauge, the rate (D9) of a growing sum, and the
  average between two points of a histogram, and the title says which. Missing points stay empty.
  - The time is that of the filter, else the last hour. Of more than 240 points every second one is left out,
    as often as needed.
  - Enter on the chart opens the trace of its last exemplar, if it has one.
- **T12** From 100 columns and 20 rows the screen has the views, one line with the active filters, and the list.
  Smaller screens have only the list.
  - From 34 rows (26 for spans and metrics) two charts are above the list: logs or requests per second with
    failures, and p50, p95 and p99. `c` hides them, and then one line has their numbers.
  - An empty chart says why: nothing came in that time, not all was counted, or it begins later.
  - From 34 rows the selected entry shows below.
- **T13** `f` opens the filters: service, environment, time, level and search. Up and down choose one, left and
  right change it at once. `s` or Tab, `v`, `t`, `l`, `e` and `/` change one directly. Esc closes what is open,
  or removes filters one by one.
  - `m` picks what services are compared by, space stops a moving list, and `f` on a row of an entry shows only
    data with the same value. The foot names at most six keys, and `?` all.
- **T14** The mouse selects, opens (second click) and scrolls, and clicks views, filters and pickers.
  `--no-mouse` leaves it to the terminal.
- **T15** From 26 rows the chart of the spans view is the lens (D13), with one sentence that compares the
  last fifth of the time with what came before.
- **T16** The services view compares p95, part failed, requests or error logs: over time, `NOW`, `BEFORE` and
  `CHANGE`. Parts of time that are not complete are not drawn, and a long empty time before the first data is
  cut.
- **T17** `v` goes through the environments that sent something, and all of them. The chosen one holds in every view
  except uptime, and is written at the top like other filters (T13).
- **T18** The charts over time mark each deploy (D15) of what is shown with a line and the version, and the views of
  services and of one entry name the version.
- **T19** Enter on a service opens it in detail (D16): how it does, its requests over time with its deploys
  (from 30 rows), its operations and its calls. It stays live, less often when counting takes long. `t` and `v`
  work there too. Enter on an operation or a call shows its spans, and on the first line all its spans.
- **T20** The trace view begins with one line about the cause, then has spans as bars and logs as `◆`. The text
  of a log is not cut while there is room beside its marker. From 100 columns and 24 rows the selected span and
  each span's own time are below.
- **T21** The full view says where it is (`logs › its text`, `372 of 500`). After the text comes what went
  wrong, then short values, stack traces with their lines (at most 2000), and ids. Attributes of the first
  `exception` event of a span count as its own.
  - Two or more frames of libraries in a row are one line that counts them, and `l` shows them. Theirs are those
    with `[library]` (H22) or a known folder, such as `node_modules` or `site-packages`. `devour errors <id>`
    does the same, and `--json` leaves nothing out.
  - `n` and `p` go to the next and the previous entry, on the same field.
  - From 100 columns and 20 rows its trace and what is around it (T23) are beside it.
- **T22** From 20 rows it begins with at most four lines: level, service and age; the error; where in its trace
  it began; and for a log, how often logs like it were received in the last hour. Like it are those with the
  same pattern (D18), service and environment, at its level or higher. A part of that count is never given as
  the whole.
- **T23** Around an entry are up to 30 before and 30 after it of the same service and environment, by time,
  whatever the filters. They are looked for in the batches stored next to its own, so one that came much later
  can be missing. When there was no time to look, it says so.
- **T24** The entry is drawn first. Its trace, what is around it and the count are read after it, each for at
  most 300 ms, and a key comes before each. The count goes on where it stopped, 40 times at most. When one
  fails, the others stay and the problem is shown (T7).
- **T25** The errors view shows the last 24 hours of each error by hour, whatever the time filter: from 120
  columns in its line, and as charts of the chosen one and of all. The last hour says `so far`.
  - An opened error gets the attributes and the stack trace of its last event (K8), read as in T24. `f` on one of
    them shows the logs, or the spans, that have it.
  - What was passed on counts once (K7). It is looked for within a minute of the last trace, again after 10
    seconds, or 2 when time ran out.
- **T26** `r` marks the chosen error as resolved and `i` as ignored. It asks first: `y` marks, and any other key
  or the mouse only cancels.
  - `u` right after it undoes that, unless somebody else marked one since. When it cannot be written within 1
    second (D1), nothing changes and the foot says why.
  - `d` shows those that are done too, never in one line with others, and there `u` opens one again.
- **T27** View `7` (`profiles`) shows the functions consuming the most CPU (D24) with `%self` and `%total`
  bars, `s`/`v`/`t`/`/` filters, and `o` to toggle `self` vs `total` ordering. On a span in the trace view,
  `p` switches to the profiles view filtered to that span's trace and span ID (Esc clears the span filter).
- **T28** In the logs view, `:` opens a LogsQL query prompt (Y1–Y14) and `--query <query>` starts `devour tui`
  with one active. While a LogsQL query is active, the logs view runs it (using `.columns` where available, Y9)
  within the TUI search timeout (T4), shows up to 500 matching rows (newest at the bottom for timestamped log
  rows), and refreshes live as new logs arrive (T3). An invalid or too-large query shows its error on screen
  without crashing. `Esc` clears the query, and the active query is shown in the filter summary.
  - The foot of the logs view names `:`, and `Esc` while a query is active. An empty prompt shows examples, and a query
    that finds nothing says so.
- **T29** In the services view, `d` toggles a service dependency map overlay (D28) showing upstream callers and
  downstream callees (`calls`, `err%`, `p95`) for the selected service (or all edges if none is selected). `Esc`
  or `d` closes it.

### HTTP JSON API (`devour web`)

For processing data elsewhere, or for your own frontend.

- **B1** A separate program that only reads `--data-dir` (D1), so a search over HTTP never holds up
  `serve`. It listens only on 127.0.0.1 (default port 4319) and has no login: anyone who can use the machine
  can read the data. Use an SSH tunnel or a reverse proxy with authentication from elsewhere.
- **B2** Other sites in the same browser cannot read data.
  - A `Host` other than `localhost`, `127.0.0.1` or `[::1]` gets 403, and so does a request that the browser
    says comes from another site (`Sec-Fetch-Site`). Only `GET` and `HEAD` are allowed, without CORS headers.
  - With `--api-key-hash <sha256>` (from `devour key`), every request must send `Authorization: Bearer <key>`,
    compared in constant time, or get 401.
  - With `--cors-origin <origin>` as well (an exact `http://` or `https://` origin, never `*`), that origin is
    allowed, with `Access-Control-Allow-Origin`, `Vary: Origin`, and 204 for `OPTIONS`. Without a key it is
    refused.
- **B3** Every response carries `Content-Security-Policy: default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-origin`,
  and `Cache-Control: no-store`.
- **B4** The API is `GET
  /api/{services,service,map,deploys,errors,patterns,count,query,lens,story,logs,spans,series,profiles,uptime,slo,status,state,events}`.
  - `logs`, `spans`, `service`, `map`, `deploys`, `errors`, `count`, `profiles` and `uptime` equal `--json` (D1 to D6, D14 to D16, D24, D26, D28, K1).
  - Telemetry and errors accept `env` (D14), `/api/service` requires `service`, and `/api/errors` accepts
    `all=yes|no`, or `id`, alone or with `since`, for one group (K8). A wrong, unknown or repeated parameter gets 400 with a reason; only `where` may repeat (D25).
  - `limit` is 1 to 1,000 (default 200), and a list is at most 4 MiB. A search stops after 3 seconds between two
    batches, with `stopped_early: true`.
  - Up to `--threads` requests (1 to 8, default 4) are answered at once. All threads end on `SIGINT` or
    `SIGTERM`, or if one fails.
- **B6** `/api/state` reflects newly stored data as soon as it is on disk so clients can poll cheaply. It names the
  `version` of Devour, so that a client can tell whether it fits.
- **B7** A folder that does not exist counts as empty.
- **B8** `GET /api/status` returns a minimal public uptime summary (`overall`, `checks` with `name`, `state`,
  `uptime_24h`, `uptime_30d`, `active_incidents`, `updated_ms`) with no internal URLs, reasons, logs, traces,
  or alert rules.
- **B9** `GET /api/events` waits for new telemetry: it accepts optional `after=<day>/<id>` and
  `wait_ms=<0..=15000>` (default `5000`), and answers with `changed`, `newest`, `days` and `now_ms` as soon as
  `newest` differs from `after`, or after `wait_ms` with `changed: false`. `HEAD` does not wait.
  - Waiting holds a connection but no thread, so other requests are answered meanwhile. Each thread looks at the
    disk at most every 100 ms, however many wait.
  - At most three quarters of the connections of a thread may wait. More get 503 with `Retry-After: 1`.
  - At the end of the program, those that wait are answered with `changed: false`.
- **B10** `--dashboard <folder>` also shows the dashboard (X1) at `/`, on the same port, so it needs no `--cors-origin`.
  - When `--dashboard` is omitted, `devour web` looks for an installed dashboard at `<binary folder>/../share/devour/dashboard`
    (if `index.html` is there) and serves it with the same rules. `--dashboard none` disables serving the dashboard even when
    one is installed.
  - Its files are read once, at the start: at most 64 files of known kinds, 8 MiB together, one folder deep. Anything else,
    such as a link, or a folder without `index.html`, ends the program with a reason. Names that begin with a dot are left out. A request
    never opens a file.
  - The files hold no data, so they need no key and a link from another site opens them. `Host` is checked as in B2, and `/api` keeps
    every rule.
  - They carry their own policy: scripts, styles, fonts and requests only from here. Names with a hash may be kept for a year, the others are
    asked for again. `gzip` is sent to who takes it.
- **B11** `GET /api/slo` equals `devour slo --json` (D21) for the settings in `--uptime <file>`, read again each time. Without the option
  the list is empty. After 3 seconds the rest is left out, and `partial` is `true`.

### Dashboard (`dashboard/`)

For browsers, written in Blood with blood-web: plain static files that any web server can send, or `devour web` itself (B10). It has no
logins, and changes nothing in Devour. How it is built is in [dashboard/docs/ARCHITECTURE.md](dashboard/docs/ARCHITECTURE.md).

- **X1** It is its own workspace, and gets data only from the HTTP JSON API. Devour and the website build without it, and a change in it
  starts only its own checks. It loads nothing from other sites, and sends requests only to the address that the person entered.
- **X2** It asks `/api/state` where it came from. If Devour is not there, or wants a key, a person enters the address and the key of
  `devour web` (B2). It says what is wrong: a wrong key, a version of Devour that is too old (B6), or no answer.
  - Plain `http://` is refused, except to `localhost`, `127.0.0.1` and `[::1]`.
- **X3** The key stays in the memory of the tab. Only when the person asks for it is it kept in the browser, until they
  choose to forget it. It is never in a URL, a title, an exported file or a message.
- **X4** The views show the same numbers as the commands:

  | View | Shows | From |
  |---|---|---|
  | Overview | what is wrong in one sentence, requests, failures and p95 with their course, services with their trouble first, the services with the most errors, deploys | `services`, `lens`, `errors`, `deploys`, `uptime` |
  | Services | who calls whom; one service with its operations and calls | `services`, `service`, `map`, `lens` |
  | Errors | groups by the hour; one with its stack trace and last trace | `errors` |
  | Logs | search and LogsQL, levels over time, patterns, and groups by attribute | `logs`, `patterns`, `count`, `query` |
  | Traces | search; one trace as bars with its critical path and logs | `spans`, `logs`, `lens` |
  | Metrics | series as charts, added up by attribute | `series` |
  | Profiles | flame graph and functions by CPU, for a service, a trace or a span | `profiles` |
  | Uptime | checks, alerts, objectives and incidents | `uptime`, `slo` |
  | Dashboards | panels of your own (X9) | `count`, `logs`, `series`, `query`, `lens`, `uptime` |

- **X5** Service, environment and time hold in every view, except that uptime has none of them. The view and its filters are in the
  query of the address. Reloading, going back and opening a copied address show the same. A server that only sends the files sees that
  query when the page is loaded, so with B10 it reaches nobody but Devour.
- **X6** While the tab is visible and the time has no end, it waits for new data (B9) and reads again what is on screen, at
  most every 2 seconds. A person can pause it, and an opened entry never moves. Only a pause and a Devour that does not answer are shown.
  - One request waits, and at most 3 others run at once. When a filter changes, older ones are cancelled, and a late
    answer is never shown.
- **X7** It never shows less than it knows as if it were all: `stopped_early`, `more`, `other_count`, `partly_counted` and
  `unreadable_batches` are said beside the data. The newest step of a chart is marked while it is not complete.
  - When reading fails, the old data stays, with its age and the reason. An empty view says why.
  - An answer without a field that must be there is an error, and is never read as zero or empty.
- **X8** Text from outside is only ever text: never markup, a style or a link. Control characters and marks that
  reverse direction show as in D4. Times in nanoseconds, IDs and whole numbers of 64 bits are exact.
- **X9** A person can make dashboards of panels. Each source has its own looks, and no other is taken:
  - logs: bars, lines, area, number, ranking, table, log lines; a metric (D23): the same without log lines;
    LogsQL (Y1): table, ranking, number; requests (D13): heatmap, p95 as a line, number; uptime: incidents of a day; a note.
  - At most 20 dashboards with 24 panels each. They are kept in the browser, and go in and out as one JSON text.
  - A text that is damaged, too large or has unknown fields is refused whole, and changes nothing.
- **X10** Everything works with the keyboard alone, from 360 pixels of width, in light and dark, and with contrast as in WCAG 2.2
  AA. Color is never the only sign, each chart also has its numbers as a table, and nothing moves with
  `prefers-reduced-motion`.
- **X11** Limits: 200 rows in a list, 20 lines and 240 steps in a chart, 4 MiB for one answer, and at most 600 KB to load,
  compressed with gzip. `dashboard/tools/site` refuses more. More rows or lines are counted and said.
- **X12** A picture is data that one place paints, in flat shapes and the colors of the theme, at most 24,000 in one picture. A line is cut where
  a value is missing. A day of a check has 48 slots: with an incident, without one, or not known.
- **X13** Dragging across a chart chooses that time. Dragging across the heatmap of durations asks what differs there (D13).
- **X14** Every view is built from the same layers, and none knows another. `blood check` and `dashboard/tools/rules` refuse the opposite.
- **X15** One trace is a tree. Each span stands below its parent, with lines that show whose child it is, and folds with all below it, whose number
  is said.
  - A bar is solid where the span itself works, and pale where one of its children runs. Its own time is the sum of the solid parts.
  - The critical path (D19) or only the failures can be shown. The spans above them stay, so that each still has its place.
  - Each service has one color. A failed span has a sign, and opened it shows its error first.
  - Four or more like spans in a row, with nothing below them, stand as one row with their number, and spread when a person asks.
- **X16** The Profiles view shows an interactive flame graph from `/api/profiles?tree=yes` (D24) above the flat functions table.
  - Each frame's width is proportional to its `total` time. Clicking or activating a frame via keyboard zooms into that frame
    (stored in the URL as `focus`), showing its ancestors full-width above it and a reset control.
  - Frames matching the search query are highlighted. Tiny omitted or `tree_dropped` frames are stated (X7). Colors come from
    theme tokens, and every frame has its details as text and remains usable with the keyboard alone (X10).
- **X17** Logs and spans are narrowed by what they hold. An attribute of an opened one can be kept or left out (D25), and its service and
  environment become the scope. The lines on screen name their fields, and one of them shows its ten most frequent values, counted in the whole
  time with the same filters (D26).
- **X18** While a condition is typed, at most 12 names, then values, are offered. Names are those of the entries on screen, and the view says so.
  Any other can be typed. Nothing is asked before a name is complete, and a condition that Devour would refuse is not sent.
- **X19** An opened log leads to the 10 logs before it and the 10 after it in its stream (Y12), at an address of its own. It reads what was
  received from an hour before that log on, and says so when the log is not there.
- **X20** Exact UTC time ranges and in-trace span search:
  - The dashboard accepts explicit UTC `from` and `until` timestamps (ISO-8601, with or without seconds or `Z`), validates `from < until`, and writes them to the URL as a fixed range (`Between`). Invalid or reversed times are rejected with a clear message and never silently adjusted.
  - Inside a single trace view, spans can be searched case-insensitively by name, service, status message, span ID, or attribute keys and values (`find` in the URL). Matching spans keep their ancestor chain visible so the call path stays intact; unrelated branches are hidden, and an empty result says so clearly.
- **X21** Log row actions: an opened log entry offers a permalink copy (`Copy link` for its `around` address), the logs view provides a `Wrap` / `Unwrap` toggle for long lines, and both log lines and LogsQL table rows can be copied as NDJSON (`Copy JSON`) with proper JSON escaping.
- **X22** Read-only paging on Logs and Traces: requests default to 200 rows and can be raised to 500 or 1,000 via the URL (`limit`). When `more` is true, the view offers `Show up to <next>` (up to 1,000) and `Older before <time>`, which steps the window's `until` boundary to the oldest row shown without modifying server data (B2, X1).
- **X23** OTLP span links: an opened span in the Traces view displays its `links` (trace ID, span ID, and attributes) with a clickable link to the target trace and span, and in-trace span search matches link trace/span IDs.
- **X24** Log columns: up to 4 attribute or standard fields can be pinned as inline columns on log rows via the `cols` URL parameter and toggled from the Fields sidebar or removed from the active column chips.
- **X25** Saved queries and query history: the Logs view keeps up to 20 named saved queries and 20 recent submitted searches/LogsQL queries in browser `localStorage` (`devour.queries`). Corrupt stored JSON is reported without overwriting or losing state until the user saves a new entry.
- **X26** Board template variables: `{{name}}` placeholders in a panel's `title`, `text`, `filter`, `by`, or `sum` (up to 8 distinct variables per board) surface an input bar on the board view backed by `var.<name>` URL parameters. Set values are substituted before querying; filter lines with unresolved placeholders are omitted rather than sent literally.
- **X27** Period-over-period comparison on Boards: a `compare` URL parameter (`1h`, `24h`, `7d`) fetches the same window shifted earlier and overlays a muted previous-period aggregate series on line/area charts, or displays the previous value and percentage delta beside Number panels.
- **X28** AI calls view (`?v=ai`, shortcut `a`): reads spans from `/api/spans` and extracts OpenTelemetry GenAI spans (`gen_ai.request.model`, `gen_ai.response.model`, `gen_ai.system`/`gen_ai.provider.name`, `gen_ai.operation.name`, `gen_ai.usage.input_tokens`/`output_tokens`, `gen_ai.usage.cost`, `gen_ai.response.finish_reasons`, with `llm.*` fallbacks). Shows KPI totals (calls, input/output tokens, reported or transparently estimated USD cost, p50/p95 latency), a per-model breakdown table, and a filterable calls list linking each call to its trace and span.

### MCP (`devour mcp`)

The tools are `list_errors`, `list_error_groups`, `list_services`, `get_service`, `search_logs`,
`list_log_patterns`, `count_logs`, `query_logs`, `search_traces`, `get_trace`, `list_metrics`, `get_metric`, `get_profiles`, `list_deploys`,
`uptime_status` and `list_incidents`.

- **M1** A separate program that the client starts, over stdin and stdout, or over Streamable HTTP (`POST /mcp`
  on `127.0.0.1`) with `--port <number>`, `--threads 1..=8` (default 4), and `--api-key-hash` and the `Host`
  rule as in B2. It writes no file and reads only the `--data-dir` given at the start; no tool can choose
  another. On stdio, stdout holds only MCP.
- **M2** It speaks version `2026-07-28`, where every request names its version, and `2025-11-25` and
  `2025-06-18`, which begin with `initialize`. Another version is answered with the list of supported ones.
- **M3** Every request with an `id` is answered exactly once, in order. Notifications are not answered. A
  damaged line is answered with an error and does not end the program.
- **M4** A line is at most 1 MiB and nested at most 32 deep. A longer one is discarded while it is read, and
  answered with an error.
- **M5** Results equal `--json` of the same command (D1 to D6). `limit` is 1 to 200 (default 20). A list is
  at most 256 KiB, newest first; entries that do not fit are left out whole and counted in
  `left_out_for_size`.
- **M6** A search stops after 10 seconds, between two batches, and returns what it found with
  `stopped_early` and `more` set to `true`.
- **M7** A wrong or unknown argument, or data that cannot be read, is a tool result with `isError` and a
  reason that a model can act on. Nothing is ignored silently. An unknown tool or method is a protocol error.
- **M8** Logs and spans are written by the observed applications, so they can hold instructions for a model.
  Devour cannot prevent that. It says so in its server instructions and in every tool that returns such text.
- **M9** Closing stdin ends the program with code 0. Closing stdout ends it at the next answer.

### Releases and updates (`devour update`)

- **V1** Devour never looks for updates by itself. `devour update` takes the newest release, and only if it is newer; an
  older one only with `--version`. `--check yes` asks only for the number. A program that was built from source does not
  know where releases are and needs `--from`.
- **V2** Downloads use `curl` with `https` and time limits, and have a size limit. The program must have exactly one
  SHA-256 in the list of the release, and it must match. Releases also ship `devour-dashboard.tar.gz` (the built
  `dashboard/dist` files), listed in `SHA256SUMS`; when present it is verified the same way. This protects against damage,
  not against somebody who can change the release.
- **V3** The new program is run once before it is used, and must say the expected version. If anything fails, the old one
  is unchanged and nothing is left behind. When updating an already-installed dashboard, `devour-dashboard.tar.gz` is
  extracted to a temporary directory and validated with B10 before replacing; any failure leaves the old dashboard intact.
- **V4** The old program is kept as `<name>.old`, and the new one takes its place in one step, so there is a program at every
  moment. A running `serve` goes on with the old one until it is restarted. `release/install.sh` obeys V2 and V3 too, and
  installs `devour-dashboard.tar.gz` at `../share/devour/dashboard` (or `$DEVOUR_DASHBOARD_DIR`) when present unless
  `DEVOUR_NO_DASHBOARD=1`.

## 8. Configuration

Invalid settings are refused at the start, with a message that says what to change.

- **C1** The interval of a check is 1 second to 1 day.
- **C2** A timeout is more than 0 and less than the interval.
- **C3** `fail_threshold` and `recover_threshold` are 1 to 100.
- **C4** The queue holds 1 to 1,000,000 batches. `ingest.overflow` is `reject` or `drop_oldest`.
- **C5** `batch_max` is 1 to 10,000.
- **C6** The time limit for a write is 100 ms to 60 seconds.
- **C7** A request body is 1 KiB to 64 MiB (default 4 MiB).
- **C8** 1 to 10,000 connections (default 64).
- **C9** The wait for a client is 100 ms to 60 seconds (default 10 seconds).
- **C10** 1 to 4 server threads, never more than connections.
- **C11** `retention_days` is 1 to 36,500.
- **C12** At most 50 checks, with unique names of 1 to 100 characters and no control characters. URLs are
  `http` or `https`. A webhook is `https`, unless private addresses are allowed. Unknown fields in the
  settings file are refused, and so is a field that is there twice, so that a typing error is not ignored.
- **C13** At most 50 alerts, with names unique among alerts and checks. `within_seconds` is 10 to 3,600 (default
  300) and at least `every_seconds` (default 10, limits of C1). `fail_after` and `recover_after` follow C3
  (default 1). A log rule needs `at_least` of 1 or more; a metric rule needs exactly one of `above` and `below`, and
  at most one of `percentile` (above 0, below 100) and `divided_by`.
  Fields of another kind are refused.
- **C14** Fields of another kind of check are refused. The default interval is an hour for `certificate` and a
  minute for the others.
  - `tcp` and `certificate` need a valid host name or IP address, and a port of 1 to 65,535. `days_left` is 1 to
    365.
  - A `heartbeat` needs a unique `id` of 1 to 64 lowercase letters, digits, `-` or `_`, and `every_seconds` of
    60 seconds to 40 days. `grace_seconds` is 0 to 7 days (default 300), and `fail_after` is 1 by default.
- **C15** `--listen` may be given up to 4 times. Without it: `127.0.0.1:4318` and `127.0.0.1:4317`. H5 holds
  for each. If an address is in use, `serve` stops, names it and says what to run next.
- **C16** At most 50 `scrape` targets: a unique `name` (C12), a `url` like a check, `every_seconds` 5 to 3,600
  (default 15), `timeout_ms` less than that (default 10 seconds, or half the interval if shorter), at most 20
  `labels`, and `bearer` for a key. Private addresses, including this machine, need
  `allow_private_addresses`.
- **C17** An alert can use `requests` (W9), with exactly one of `above` and `below`, or `errors: "new"` (W10).
  It has at most one of `metric`, `requests` and `errors`. `at_least` for `requests` is 1 to 1,000,000.
- **C18** `notify` lists at most 10 destinations. Each has a `type` and a unique `name` (C12; by default its
  type). Fields of another type are refused, and URLs obey the rule for webhooks in C12.
  - `json`, `slack`, `discord` and `teams` need a `url`. `telegram` needs `token` and `chat`, and `pagerduty` a
    `key`; both may have a `url` for another server.
  - `email` needs `server` (`host:port`), `from` and `to` (at most 20 addresses), and may have `user` and
    `password`, which go together. `tls` is `implicit`, `starttls` or `off`; `off` needs
    `allow_private_addresses` and no password.
  - `webhook` is a shorter way to write one `json`, `slack` or `discord` destination.
- **C20** `--browser-origin` may be given up to 16 times: scheme, host and port, in small letters, never `*`.
  `--browser-key-hash` needs it and `--ingest-key-hash`, and must be another key.
- **C21** `--syslog <address>` and `--syslog-unix <path>` may each be given once, alone or together. On an address other than
  loopback, `--syslog-from <networks>` must name who may send, such as `10.0.0.0/8,192.168.1.7`: syslog has no key, and UDP can
  claim any sender. `--syslog-unix <path>` takes a non-empty path of at most 100 bytes; `--syslog-from` applies only to `--syslog`.
  `--syslog-offset <duration>` is the zone of times without one, such as `7h`. Only IPv4 outside loopback, and at most 256 connections.
- **C19** `--memory` is 16 MiB to 64 GiB. The default is 64 MiB, or more if other settings need it. It must hold what is
  set aside, one arriving body, and twice the largest batch in the queue; else `serve` does not start and says how much
  is needed.

## 9. Security

- Devour listens only on 127.0.0.1 by default.
- The ingest key is stored as a hash. `devour key` makes a random key of 256 bits, so SHA-256 without a salt
  is enough.
- Bodies, connections and waiting times are limited.
- Recognized secrets are covered before they are stored (G1 to G7).
- Checks can refuse private addresses, against SSRF (U3).
- There is no `unsafe` in our code, which the compiler checks, and dependencies are locked in `package.lock`.

## 10. Performance limits

These are targets. Real time here means *soft* real time: latency is kept low and measured, but Linux
scheduling, page faults and disk I/O can add delays that Devour does not control. Measurements are in
[docs/BENCHMARKS.md](docs/BENCHMARKS.md).

| ID | Limit | Checked with |
|---|---|---|
| P1 | RSS ≤ 20 MB under steady load, not growing with time or traffic | 24-hour soak test |
| P2 | All buffers and queues have a fixed capacity, computed at the start | review, load of 10× capacity |
| P3 | When full, memory does not grow: `reject` answers 429, `drop_oldest` drops the oldest (Q1 to Q4) | load test, simulation |
| P4 | A live view never makes the server wait, and a slow one is told what it missed | slow reader test |
| P5 | The ingest path takes no lock where safe code allows it, else only for a short, measured section | contention benchmark |
| P6 | From ingest to the terminal in under 1 second (p99) | end-to-end benchmark |
| P7 | Idle CPU under 1% of one core | benchmark |
| P8 | Sending never blocks the application. If Devour is gone, the exporter drops data and the application goes on (A6) | test without Devour |
| P9 | The release binary is ≤ 5 MB. Only a note while Blood is young | `blood/scripts/check.sh` |

## 11. Target workload

An ordinary web server, or a gateway for AI models with tool calls and streamed answers: more traffic
and longer requests. F1 and F3 are not built yet (batch-level tail-aware sampling is built in H20).

- **F1** A streamed request is an ordinary span with attributes: time to the first byte or token, length of
  the stream, bytes and tokens sent, final status. State for each open stream has a fixed size, and the
  number followed is limited; the rest is counted.
- **F2** Tail sampling (optional): failed and slow spans are always kept, others are sampled to stay under a
  limit. Request, error and latency counts stay exact (I8).
- **F3** The cardinality of attributes and labels is limited for each key and in total. Values beyond it are
  joined as `__overflow__` and counted.
- **F4** Throughput: at least 10,000 spans a second on 1 vCPU within P1. This is a target, to be confirmed on
  users' servers.

## 12. Liveness and timeliness

- **L1** After clients stop sending, the queue and the writer become empty: every accepted batch is stored,
  dropped (`drop_oldest`), or lost in a crash. Assumes a fair writer.
- **L2** Every call to the outside has a timeout: checks, SQLite, fsync, notices, the network. A timeout gives a
  classified error and never hangs. An `fsync` stuck in the kernel cannot be cancelled, so past C6 the writer is
  reported as `Stalled`. There is no second writer thread, and only shutdown waits for the writer, with a
  deadline (E4).
- **L3** A `Down` notice is sent at most `fail_threshold × interval + timeout + 10 seconds` after an outage
  begins, if the destination answers and no other notice waits for it. An email may take 30 seconds.
- **L4** If storage hangs, ingest falls back to the policy of the queue, waits for nothing without a limit,
  and recovers by itself when storage returns, without leaking memory, files or tasks.
- **L5** Retention runs at the start and before the first write of each new UTC day, so a full disk can free
  itself. The number of partitions up to today never exceeds `retention_days`, except those that could not be
  deleted (R8). A stuck deletion is reported as `Stalled` (L2), and stops between two days once shutdown begins
  (E4).
- **L6** An alert is sent at most `fail_after × every_seconds` after the data that violates it was received,
  plus the time to store and read it (W5) and to send. Assumes that reading keeps up, and L3. A late
  heartbeat is known within one second of its deadline (U11).
- **L7** `devour doctor` waits at most 5 seconds for each answer of the server, and with `--send` at most 10 seconds for
  its log. If one of these passes, that is a problem that it names.
- **L8** New settings (U14) hold at most 5 seconds after the file was written, and meanwhile nothing that arrives is
  refused or lost for it.
- **L9** A request that waits for new data (B9) is answered at most 200 ms after the data can be read, or after its
  `wait_ms`, unless another request keeps its thread busy.
- **L10** The dashboard shows new data at most 3 seconds after it can be read, while its tab is visible and no search takes
  longer. A request without an answer for 10 seconds, or 20 for one that waits, is cancelled and said (X7). It tries
  again after 1 second, then twice as long each time, at most 30, also when `devour web` was started again. What Devour
  refuses (400 to 499) waits 30 seconds.

- **L11** A syslog message is offered to the queue at most a second after its last byte came. With 256 connections, the one that was
  silent longest is closed for a new one.

## 13. Events in the environment

- **E1** `fork`: IDs and random values come from the operating system, so that two processes never make the
  same ones.
- **E2** The wall clock jumps: durations and order use the monotonic clock. Wall time is only for the names of
  partitions and for retention, which R3 and R5 protect.
- **E3** The disk is full or read-only: the writer stops, ingest follows the policy of the queue, and synced
  data is not damaged.
- **E4** SIGTERM: waiting batches are written until a deadline. What is left is counted as lost and reported.
  From the start of shutdown new batches get 503. A batch whose write is still stuck at the deadline counts
  as lost, although it may still be stored.
- **E5** Restart: every open incident is restored from `uptime.db`. There is no second `Down`, and `Recovered`
  names the original `down_since`. Counts that had not reached their threshold begin again. Unsent notices
  are sent. The incident of a check that is no longer in the settings is closed without a notice.
- **E6** DNS or the network fails during a check: it counts as `Failed` and never crashes the checker. So if
  Devour's own network is down, every check fails.

## 14. What checks what

See [docs/VERIFICATION.md](docs/VERIFICATION.md).
