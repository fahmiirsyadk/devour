# Devour specification

Status: draft 0.1. This document is written before the code. In this project, "correct" means "does
what this specification says", so a change of behavior starts here ([AGENTS.md](AGENTS.md), R1).

Every property has an ID, and a test names the ID that it checks.

| Prefix | Topic | Prefix | Topic |
|---|---|---|---|
| A | assumptions | N | notices |
| B | HTTP JSON API | P | performance limits |
| C | configuration | Q | ingest queue |
| D | reading data | R | retention |
| E | events in the environment | S | storage |
| G | covering secrets | T | terminal view |
| H | ingest servers | U | uptime checks |
| I | invariants | V | target workload |
| K | error groups | W | alerts |
| L | liveness | M | MCP |

R1 to R8 here are about retention. The working rules in AGENTS.md also use R1 to R20.

## 1. What Devour is

One program for light observability and uptime monitoring, written in Blood (`blood/`). It:

- takes traces, logs and metrics over **OTLP/HTTP** (port 4318) and **OTLP/gRPC** (port 4317),
  metrics from Prometheus remote write, and logs from Loki clients. What is stored is always OTLP;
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
| `aingest` | OTLP servers over HTTP and gRPC, Prometheus, Loki, covering secrets | Yes |
| `astore` | SQLite for each day, readers, error groups | Yes |
| `awatch` | network checks, webhooks, scraping of `/metrics` | Yes |
| `devour` | the program: commands, views, wiring | Yes |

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

- **U1** A `url` check is a `GET` that follows up to 5 HTTP redirects (`301`, `302`, `303`, `307`, `308` with a
  `Location` header) within the same timeout budget and subject to U3 on every hop, unless `expect_status`
  matches the redirect status itself. It is `Up` when the final status is `expect_status`, or 200 to 399 when
  that is not set. Anything else is `Failed`: another status, too many redirects, a bad redirect target, a
  DNS failure, a refused connection, an invalid certificate, or a timeout. The reason is stored without URLs
  (U6). Only the head of each answer is read. Blood's client supports only TLS 1.3 and IPv4, so a healthy
  server with only TLS 1.2 or IPv6 shows as failed, and the reason says so.
- **U2** Checks are independent. A slow check does not delay another, and no check has two attempts at
  once. The schedule follows the monotonic clock, and missed turns are not made up. Observations carry
  wall time, because people read it, but never earlier than the one before (A1, I5). A jump of the
  clock changes the length of an incident on screen, not when a notice is sent.
- **U3** Private, loopback and link-local addresses are refused unless `allow_private_addresses` is
  `true`. What is checked is the address that is really contacted, not the name.
- **U4** Stored for each check: its last state, its incidents, and counts for each UTC hour (succeeded,
  failed, response time). Counts are exact. Single observations are not stored. Counts and closed
  incidents are deleted after 400 days. They live in `uptime.db`, which is not a partition, so
  retention does not touch it (R4).
- **U5** Uptime is computed only from observations that exist. Time without any, for example while
  Devour was not running, shows as unknown. Percentages are rounded down, so 100% means that nothing
  failed.
- **U6** URLs, addresses, tokens and passwords from the settings are never stored or printed, because they can be
  secrets. Only the names of checks and destinations are shown. The settings file is read once, at the start.
- **U7** A failure to write `uptime.db` stops neither checks nor notices. Memory is the reference and
  the file is its copy for a restart. What could not be written is tried again at the next observation,
  and writing twice changes nothing.
- **U8** A `tcp` check (`host:port`) is `Up` when a connection opens in time. Nothing is sent. All
  addresses of the name are tried in turn, IPv4 and IPv6, and share the time equally.
- **U9** A `dns` check is `Up` when the resolver of this machine gives at least one address, and
  `expect_address` is among them if it is set. Only the resolver is contacted, so U3 does not apply. It
  includes `/etc/hosts` and the resolver's cache.
- **U10** A `certificate` check (`host` or `host:port`, port 443 by default) is `Up` when the TLS
  handshake succeeds, the chain and the name are valid, and the certificate is valid for `days_left`
  more days (default 14). The TLS 1.3 limit of U1 applies.
- **U11** A `heartbeat` check waits for a scheduled job to send `POST /heartbeat/<id>` each time it
  finishes. It is `Up` when that arrives, and `Failed` when `POST /heartbeat/<id>/fail` arrives or
  `every_seconds + grace_seconds` pass without a report, and again after every further
  `every_seconds`. So the counts of U4 count turns, not attempts.
- **U12** The deadline of a heartbeat follows the monotonic clock, so a jump of the wall clock does not
  make it late (E2). After a restart it goes on from the last stored observation. A deadline that passed
  while Devour was not running is not a failure, because the report may have come when nobody listened:
  Devour waits for one more full turn. The same holds before the first report.
- **U13** A report is answered with 200 when accepted, 404 when no heartbeat has that `id`, and 429 when
  too many are waiting. Accepted does not mean stored: reports of about the last second are lost if the
  process is killed.

### Alerts

An alert is a rule in the same settings file (`alerts`). It looks at stored data instead of a URL. Each
evaluation, good or bad, goes into the same state machine as a check, so I1 to I5, U7, N1 to N4 and E5
hold for alerts too.

- **W1** A log rule counts logs that match (`service`, `severity` or worse, `contains`) and were
  *received* in the last `within_seconds` by the server's clock, to the second. It is violated at
  `at_least` or more. The time inside a log is not used, because the sender's clock can be wrong.
- **W2** A metric rule looks at every series of one metric (`metric`, the whole name, and `service`).
  Its value is the one that T11 draws: the rate per second for a growing sum, the average for a
  histogram or summary, and the value itself otherwise. It is violated when any one series is over
  `above` or under `below`. A series keeps its last known value while that was received within
  `within_seconds`.
- **W3** Unknown is not good. A metric without a value in `within_seconds`, or a partition that cannot
  be read, gives no evaluation: an alert that fires goes on firing, and one that does not stays quiet.
  With `alert_without_data`, a silent metric counts as a violation. Zero logs is a known count, unless
  the server has not yet run for one `within_seconds`; until then a firing log alert is not closed. A
  damaged batch is skipped and reported.
- **W4** After a restart the window is read again from the partitions, so logs that came before the
  restart, or were stored just before the process was killed, still count.
- **W5** Each batch is read once for all rules. When reading falls behind, that is reported, and until it
  has caught up no rule is found good. A log rule can still be found violated, because a partial count
  is never larger than the real one.
- **W6** Memory is bounded: at most 3,601 counters for a log rule and 1,000 series for a metric rule.
  Further series are not evaluated, and that is reported once.
- **W7** A notice holds the name of the rule, the count or value, the limit, and for a metric the service
  and attributes of the series. The text of a log is never sent.
- **W8** Alerts and checks are kept apart in `uptime.db` (since schema 2; older files are upgraded), in the views,
  and in notices (`alert` and `resolved` instead of `down` and `recovered`). An alert has no uptime
  percentage.
- **W9** A request rule (`requests`) judges the requests of a service in the last `within_seconds`, from
  batch notes only (S12): `p50_ms`, `p95_ms`, `p99_ms`, `failed_percent` or `per_second`, with `above` or
  `below`. Without `service`, each service is judged on its own and one is enough. Percentiles are upper
  bounds (D12). A service with fewer than `at_least` requests (default 10) is not judged, and when
  nothing can be judged W3 applies. `per_second` ignores `at_least`: no requests is a known zero once the
  server has run for one `within_seconds`, so `below` needs a `service`. Time is precise to a sixtieth of
  the window, at least one second, and a rule follows at most 200 services.
- **W10** An error rule (`errors: "new"`) is violated while an error group (K1) was first seen, or came
  back after it was resolved, within `within_seconds`. The notice names the kind of error and the
  service, not the message (W7). Ignored groups do not count.

- **W11** `environment` limits an alert of any kind to data of one environment (D14).

### Error groups (`devour errors`)

- **K1** `serve` groups every failed span and every log of level error or worse. A group has the same
  service, environment (D14), source (span or log), kind and message. The kind is `exception.type` of the first `exception`
  event, else the attribute `exception.type` or `error.type`, else the name of the span. The message is
  `exception.message`, else the status message, else the text of the log.
- **K2** Messages are compared without the parts that vary: only the first line, at most 300 characters;
  words that hold a digit or `@`, and quoted text, count as equal. Codes such as `E1001` or `ORA-942`
  stay different. An application can choose the group itself with the attribute `devour.fingerprint` or
  `maple.fingerprint`.
- **K3** Each batch is counted exactly once, also after `kill -9`: the counts and the position are stored
  in one transaction in `errors.db`. The same error in one trace in one batch counts once. Batches
  without a note (S11) and damaged ones are skipped. A batch that is stored late, on the day before the newest
  one, is counted too. The first start begins with the last 24 hours.
- **K4** A group keeps counts for each hour (30 days), when it was first and last received, and its last
  trace. The message shown is the first one, with secrets covered (G1). There are at most 5,000 groups;
  those not seen for longest go first, and any not seen for 90 days.
- **K5** A group is `new` when first seen in the time shown, `open`, `resolved`, `back` when received
  again after it was resolved, or `ignored`. `devour errors --resolve`, `--ignore` and `--reopen <id>`
  change that, also while `serve` runs. Only this and `devour uptime --pause` (N8) write to the data folder beside `serve`.
- **K6** Grouping delays neither receiving nor storing. A new error shows at most 5 seconds after it is
  stored, as long as reading keeps up. A failure is reported once and tried again.

### Notices

- **N1** Every `Down` and `Recovered` is sent to each destination, in order for one check, *at least once*: it
  counts as sent only after the destination accepts it, and can arrive twice when the process dies in
  between, or when the answer of the destination is lost. The `id` is the same for a repeat, and for the `Down` and `Recovered` of one incident.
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
- **N7** `email` is sent over SMTP, always inside TLS 1.3 unless `tls` is `off`: from the first byte (`implicit`, the default on port 465),
  or with `STARTTLS` (`starttls`, the default elsewhere). If the server does not offer that, or sends anything between its answer and the
  handshake, nothing is sent: neither the password nor the message. It is accepted with the server's `250` after
  the message, and only when it took every recipient.
- **N8** `devour uptime --pause <name> --for <time>` holds back the notices about one check or alert, and
  `--pause-all` about everything. Checks, alerts, incidents and counts go on as before. An incident that begins
  and ends while its notices are held back is never told, also when Devour is restarted in between. One that began
  before the pause, or is still open when it ends, is told then, within 2 seconds, in order.
- **N9** A pause survives a restart. It takes effect within 2 seconds. A notice whose sending had begun before
  that is still sent. A pause lasts 1 minute to 30 days by the wall clock. If that clock goes back to before the
  pause began, the pause does not hold, so that a wrong clock cannot silence Devour for longer (E2). `--resume`
  and `--resume-all` end it. `devour uptime`, the terminal and MCP
  say what is paused and until when.
- **N10** Recurring UTC quiet hours (`"quiet_hours": [{"from": "HH:MM", "until": "HH:MM"}]`, up to 16 windows in
  `uptime.json`) hold back all notices during each active window with the same semantics as N8. Overnight windows
  (`from > until`, e.g. `22:00` to `06:00`) wrap across midnight UTC; equal `from` and `until` or invalid times
  are refused at startup.

## 5. Ingest and storage

- **I6** Memory for ingest is bounded. When the queue is full, `ingest.overflow` decides (Q1 to Q4). No
  buffer grows without a limit.
- **I7** 200 is answered only after a batch is in the queue. A batch that was answered with 200 is not
  lost once the writer has synced it (A2). At risk between the two are the queue and one writer batch.
  The writer never waits for a full batch.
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
- **Q5** The queue is also full when its bytes reach their limit (C19). What the writer has taken counts until it is
  durable, and it takes at most half of the limit at once, except for a single batch. So `drop_oldest` can always make
  room for the newest batch. An empty queue accepts any batch.

### Storage

- **S1** One writer batch, up to `batch_max` batches from the queue, is one transaction in one partition:
  all of it is stored or none.
- **S2** A batch counts as stored only after `COMMIT` with WAL and `synchronous=FULL` (A2).
- **S3** Batches are stored in the order of the queue.
- **S4** A failed write is tried again with the same batch, after 100 ms, doubling up to 5 seconds. The
  writer takes nothing new before that batch is stored. A repeat never duplicates data, even if a commit
  that was reported as failed was stored: each row is unique for its process and number, and the ID of
  the process comes from the operating system (E1).
- **S5** The partition is the UTC day on which the first batch of a writer batch was received. A writer
  batch that crosses midnight is not split, so that S1 holds.
- **S6** A partition with an unknown schema version is refused and not changed.
- **S7** Compression never changes data: what comes out is what went in, byte for byte. Stored content is
  never longer than the original; if it would not get shorter, it is stored as it is. Compression is done
  before the first attempt to write, so a repeat (S4) writes the same bytes. The writer compresses while
  the queue is short, so that clients do not wait; when it falls behind, the server threads do.
- **S8** Schema 1 holds the kind of signal, the encoding and the decompressed body, with `encoding` 1
  (Protobuf) or 2 (JSON). Schema 2 adds 3 (Protobuf) and 4 (JSON), whose body is raw DEFLATE (RFC 1951). A
  partition of version 1 is upgraded in one transaction, without changing its rows.
- **S9** Schema 3 adds `trace_filter`: for each batch of traces or logs a Bloom filter of its trace IDs,
  written in the same transaction (S1). A filter can say "maybe" for a trace that is not there, but never
  the reverse, so a search with filters finds exactly what a full read finds. An empty filter means
  "unknown", and the batch is read. A body with more than 65,536 changes of trace gets an empty filter,
  so that building one has bounded memory (H3). Partitions of versions 1 and 2 are upgraded in one
  transaction; their old batches have no filter. The filter and its hash are part of the file format and
  do not change without a new version.
- **S10** Schema 4: metric batches also have a row in `trace_filter`, with an empty filter, so that
  batches of one kind are found without reading the others. When a partition of version 3 is written
  again, the missing rows are added in one transaction. One that is not written again can still be read.
- **S11** Schema 5 adds `batch_note`: one row for each batch, written in the same transaction (S1) and
  never changed. It holds when the batch was received, its highest level (a failed span counts as 17), its
  longest span, and counts for each service (S12). A search by level, service or duration skips batches
  that cannot match according to their note, and finds exactly what a full read finds. An incomplete note
  (more than 256 services in one body, or a name over 256 bytes) never skips anything by service.
  Batches from older versions have no note and are always read.
- **S12** The counts in one note are exact: logs for each level, spans and failed spans, *requests* and
  failed requests, and how long requests and failed requests took. A request is a span of kind server or
  consumer, or a span without a parent. Durations go into buckets at most 12.5% wide, so a percentile is
  an upper bound. The note is part of the file format.
- **S13** Schema 6: a note counts each environment and version of a service (D14) apart. The table is the same,
  and the first byte of a note tells which form it has. Partitions of version 5 are upgraded in one
  transaction, and their old notes stay as they are: they know no environment, so they never skip a batch
  because of one. The limits of S11 hold for each name, and for services, environments and versions together.

### Retention (`devour serve --retention-days`)

- **R1** Only partitions entirely older than the window are deleted.
- **R2** The partition of today is never deleted (`retention_days` is at least 1).
- **R3** A partition with a date in the future is never deleted.
- **R4** A file whose name is not that of a partition is never deleted. A day is its partition file and
  SQLite's own files beside it (`-wal`, `-shm`, `-journal`). Only the name decides. Folders are never
  deleted.
- **R5** `retention_days` counts days that hold data: today and the `retention_days` − 1 newest partitions
  before it are kept. R1 follows. The reason is a wrong clock (E2): if calendar days were counted, a jump
  of ten years would delete everything. This way a jump deletes at most one day for each new day that
  begins to fill. So data of a server that is rarely used can stay longer than `retention_days` calendar
  days. With a value of 1, R5 protects nothing.
- **R6** Without `--retention-days` nothing is deleted, and `serve` says so at the start.
- **R7** The writer task deletes, between two transactions, so a partition in use is never deleted. The
  files beside a partition are deleted and synced before the partition itself, so stopping halfway leaves
  no log that could mix with a new partition, and the rest goes at the next chance. A reader that arrives
  at that moment can leave a `-shm` file without a partition. It holds no data and is removed the next
  time retention runs.
- **R8** A failed deletion stops neither storing nor the deletion of other days. It is reported, and tried
  again after 60 seconds at the earliest.

### Ingest servers

- **H1** `POST /v1/traces`, `/v1/logs`, `/v1/metrics`. Another path is 404, another method 405.
- **H2** `application/x-protobuf` and `application/json`; anything else is 415. A body may be `gzip`;
  another compression is 415. The answer has the encoding of the request.
- **H3** 200 only for a body that matches the OTLP schema entirely: structure, and the type of every known
  field. Unknown fields are skipped, as OTLP says. Otherwise 400, and nothing is stored. The range of
  numbers in JSON and the length of trace IDs are not checked. Checking allocates nothing for each message,
  so that a small body cannot use up memory.
- **H4** A body is limited by C7, before and after decompression. Beyond that it is 413.
- **H5** With an ingest key, a request without the right `Authorization: Bearer <key>` gets 401 before its
  body is read. Only the SHA-256 of the key is stored. Listening on an address other than loopback without
  a key is refused at the start.
- **H6** Every wait for a client is limited (C9): for the head, including an idle connection, for the body
  (408), and for a client that does not read its answer. The connection is then closed.
- **H7** The number of connections is limited by C8. Others wait in the kernel.
- **H8** A full queue (`reject`) is 429 and shutting down is 503, both with `Retry-After`. Delivery is *at
  least once*: if the connection breaks after a batch was accepted and before the answer arrives, the
  exporter sends it again and it is stored twice. A request cancelled before that stores nothing.
- **H18** Bodies that are still arriving share a limit (C19). A body that would go beyond it gets the answer of a full
  queue (H8), also in the middle, and nothing of it is stored. The first 16 KiB of a body over HTTP/1.1 do not
  count, so small requests get through while large ones fill the limit. What a request held is free again once it is
  answered or its connection ends.
- **H9** Several server threads share one socket. The limit on connections holds for all of them together.
  A connection stays on one thread, so its requests enter the queue in order (S3). SIGTERM stops all
  threads with the same deadline (E4). If one thread fails, all stop.
- **H10** `POST /heartbeat/<id>` and `/heartbeat/<id>/fail` (U11) obey H4 to H6. The body is ignored.
  Other methods are 405, so that a link preview or a crawler cannot send a false report.
- **H11** OTLP over gRPC, without TLS (h2c). Every address accepts both HTTP/1.1 and gRPC. Only `Export` of
  `TraceService`, `LogsService` and `MetricsService` is answered. Messages may use `gzip`. H3, H4, H5, H7,
  H8 and G1 hold, and what is stored is the same as over HTTP. Codes: a wrong body is `INVALID_ARGUMENT`,
  one too large `RESOURCE_EXHAUSTED`, a wrong key `UNAUTHENTICATED`, another service `UNIMPLEMENTED`, too
  slow `DEADLINE_EXCEEDED`, a full queue or shutting down `UNAVAILABLE`. Exporters repeat only the last two.
- **H12** A gRPC connection carries at most 16 requests at once and holds at most 2 × C7. The oldest request
  may always go on; the others wait through HTTP/2 flow control and are not refused. A body that is not
  complete within C9 of its request becoming the oldest is answered as above. A connection without
  requests is closed after C9, or after 5 minutes if it has carried a valid one, with `GOAWAY`, so that no
  request is lost. Shutting down (E4) also uses `GOAWAY`.
- **H13** Prometheus remote write 1.0 at `POST /api/v1/write`: Protobuf with Snappy, answered with 204. Each
  sample becomes an OTLP metric point. `__name__` becomes the name, `job` becomes `service.name`,
  `instance` becomes `service.instance.id`, and other labels become attributes. Names that end in `_total`,
  `_count`, `_sum` or `_bucket` become growing sums, others gauges. A stale marker becomes a point without
  a value (D8). Exemplars and metadata are skipped. With a native histogram or a series without a name, the
  other samples are stored and the answer is 400 with the number that were not. Version 2.0 is 415.
- **H14** Loki push at `POST /loki/api/v1/push`: JSON, or Protobuf with Snappy, answered with 204. Each line
  becomes an OTLP log with the same text and time. Stream labels become resource attributes, and structured
  metadata becomes log attributes. `service.name` is the first of `service_name`, `service`, `app`,
  `application`, `name`, `app_kubernetes_io_name`, `container`, `container_name`, `component`, `workload`
  and `job`, else `unknown_service`, as in Loki. The level comes from the metadata or label `level`,
  `detected_level` or `severity`, then from `level=` or `"level":` in the line, else it is empty. A valid
  `trace_id` in the metadata becomes the trace of the log.
- **H15** H13 and H14 obey the same limits: the body, its decompressed form and the result are each at most
  C7, else 413 and nothing is stored. The key may be sent as `Bearer` or as the password of `Basic`.
  Secrets are covered after the conversion (G1).
- **H16** `serve` reads the `/metrics` page of each target in `scrape` (C16), in the Prometheus text format,
  and stores it as H13 does. `job` is the name of the target and `instance` its host and port; labels with
  those names on the page become `exported_job` and `exported_instance`. Labels from the settings are added
  to every point. The type from `# TYPE` is used: `counter`, and `_bucket`, `_count` and `_sum` of
  histograms and summaries, are growing sums; without a type the name decides (H13). The time is the one on
  the page, or that of the request.
- **H17** Each scrape also stores `up` (1 or 0) and `scrape_duration_seconds`. A page that cannot be read
  entirely, is larger than C7, or does not arrive in time has failed, and nothing of it is stored. Failure
  and recovery are reported once, without the URL (U6). Missed turns are not made up (U2), and one stuck
  target does not hold up the others. If the queue is full, that scrape is lost and reported.
- **H19** With `--host-metrics <seconds>` (5 to 300, off by default), `devour serve` samples Linux `/proc/stat`,
  `/proc/meminfo`, `/proc/loadavg`, `/proc/diskstats`, and `/proc/net/dev` at that interval and stores
  `host_cpu_utilization_ratio`, `host_memory_used_bytes`, `host_memory_total_bytes`, `host_load1`,
  `host_disk_read_bytes_total`, `host_disk_write_bytes_total`, `host_network_receive_bytes_total`, and
  `host_network_transmit_bytes_total` as metrics under service `host`, without needing `node_exporter`.
  Stops cleanly on shutdown.
- **H20** Optional ingest filtering before queuing: `--drop-logs-below <severity>` (`debug`, `info`, `warn`,
  `error`, `fatal`) drops log batches whose maximum severity is below the threshold; `--sample-traces <1..=100>`
  (default 100) deterministically samples healthy fast trace batches at that percentage while always keeping
  batches containing error spans or spans >= 500 ms. Filtered batches are acknowledged with 200 OK without
  consuming queue or disk space.

The most memory that ingest uses for telemetry is set by C19, and `devour serve` prints it at the start. Of it, three
bodies (C7) for each server thread, two for the writer and 16 KiB for each connection are set aside. The rest is shared
between the queue (Q5) and arriving bodies (H18), at most half of it for the latter.

### Covering secrets

- **G1** Before data enters the queue, what is recognized as a secret is overwritten with `*` in place, in
  logs, spans and metrics. The original never reaches the disk. This is on unless `--secrets keep`.
- **G2** Text and bytes in an attribute whose name ends with a secret word are covered whole, also when
  nested: password, passwd, pwd, passphrase, secret, token, api key, access key, secret key, private key,
  authorization, cookie, credential, cvv, cvc, ssn, plus up to 64 custom names added via `--secret-name <word>`
  (3 to 64 ASCII letters/digits after ignoring `_`, `-`, `.`; refused with `--secrets keep`). Case, `_`, `-`
  and `.` make no difference.
- **G3** In other text these are covered: the value after such a name (`password=…`, `"token":"…"`,
  `?api_key=…`), after `Bearer` and `Basic`, a password in a URL (`https://user:…@`), tokens with a known
  prefix (AWS, GitHub, GitLab, Slack, Stripe, Google, npm, `sk-…`), JWTs, PEM private keys, and card
  numbers that pass Luhn. The prefix of a token and the last four digits of a card stay visible.
- **G4** Nothing but the covered bytes changes: the body still matches the schema (H3), and lengths, IDs,
  times and numbers stay. Covering twice is the same as once.
- **G5** Protobuf and JSON with the same content are covered in the same places. A character written as an
  escape in JSON can become several `*`. Bytes are overwritten with zeros, except a `/` written as `\/` in
  base64, which has no other form of the same length.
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
- **D3** The result is the `--limit` matches that were received last, ordered by the time of their source.
  A cut result always says so, and also when the last batch was received. Damaged batches are skipped and
  counted, and make the exit code 1.
- **D4** Text from outside cannot control the terminal: control characters and marks that reverse the
  direction of text are written as escapes. `--json` follows the rules of JSON.
- **D5** Memory for reading is bounded: one batch at a time, and the requested result.
- **D6** A day that retention deletes during a read is skipped and is not an error. The result can hold part
  of that day.
- **D7** `devour metrics` shows the last value of every series that reported in the hour before the newest
  metric batch. A series is one service, environment, metric name, type and set of attributes, in any order. With
  `--points yes` it shows single points, by the rules of D3.
- **D8** Values are shown as they were sent (D2). A point that its sender marked as having no value shows
  empty, not zero.
- **D9** A rate per second is computed only from two stored points in a row of one series, when the sum is
  cumulative, its start is the same and it did not fall; or from one point when the sum is a delta.
  Otherwise it is empty, so a restart never shows as a negative rate or a spike.
- **D10** A histogram shows its count, average, smallest and largest value, and the upper bounds of the
  buckets that hold p50, p95 and p99.
- **D11** `--since` and `--until` choose by when data was *received*, as a duration (`15m`, `2h`, `7d`) or a
  UTC time (`2026-12-24T07:00`). The limits are found by bisection, so data outside is not read. If the
  clock ever went backwards, a limit can be off.
- **D12** `devour services` shows each service that sent anything in that time (default: the last 15
  minutes): requests per second, the part that failed, p50, p95 and p99, logs and error logs, its newest version
  and its environments, which are counted together unless `--env` chooses one. It uses only
  notes (S11, S12), and says so when a batch in that time has no complete note.
- **D13** The lens divides a time range into 180 columns and counts the requests in each by duration, from
  notes only (S12). One part can be marked and compared with the rest in one sentence. That names first the
  service with the largest part failed (at least 3 requests, 1%, and twice the usual) and its most common
  failure, then the service whose p95 slowed most (at least 1.5 times the usual). Fewer than 10 requests on
  either side count as chance. If nothing differs, it says so.

- **D14** The environment of data is the first of these resource attributes: `deployment.environment.name`,
  `deployment.environment`, and for Loki labels `deployment_environment_name`, `deployment_environment`,
  `environment` and `env`. For a metric without one it is the label of its point with one of the last four names.
  The version is `service.version` or `service_version`. `--env <name>` keeps only data of that environment, in
  `logs`, `spans`, `metrics`, `services`, `errors` and `deploys`; an empty name is data without one. Nothing is
  guessed: other spellings of a name are other environments. `devour services` says when it could not tell the
  environment of some batches, because their notes are older (S13).
- **D15** `devour deploys` shows when a new version of a service began to send in an environment, by when it was
  *received*, for the last 24 hours or another time. A version counts as deployed when it sends for the first
  time in that range after another version did, or again after 5 minutes without data from it while another was
  deployed. While two versions run side by side, that is one deploy. Each is compared with the one before it,
  only by their own requests: it *fails more* with at least 3 failed requests, 1%, and twice the part of before,
  and is *slower* when its p95 is at least 1.5 times that of before. With fewer than 10 requests of either it
  says that it is too early to tell. Data without a version is left out. At most 1,000 deploys are kept, the
  newest.

- **D16** `devour service <name>` shows one service in detail, for the last 15 minutes or another time, from the
  spans themselves:
  - its *operations*: requests as in S12, by the name of the span. When the span has an `http.route` that its name
    does not contain, the route is added to the name;
  - its *calls*: spans of the kind client or producer, and those that name a database. A call goes to a database
    (`db.system.name` or `db.system`, with its name or address), a queue (`messaging.system` with its
    destination), or a service (`service.peer.name`, `peer.service`, `rpc.service`, the server address, or the host
    of the URL). Without any of these it has the name of the span. This is what the caller says, and is not
    compared with what other services sent.

  Each has its requests per second, the part that failed, p50, p95, p99 (S12), and its part of the time of its
  list. The largest part comes first. Times are of whole spans, so calls at the same time can add up to more than
  the request took. At most 500 operations and 500 calls are kept apart, those met first, going back from the newest
  batch; the rest is counted together and shown as such, so the sum is always exact. Batches are read from the
  newest back. When there is no time for all (T4, M6), the numbers are exact for the time from the oldest batch
  read, rates are over that time, and the result says from when it counts.

- **D17** Reading does nothing twice: whoever goes through the batches of a day reads each note (S11) and each filter
  (S9) at most once, however many batches fit.

- **D18** `devour patterns` (also `GET /api/patterns` and MCP `list_log_patterns`) groups similar logs by replacing
  variable tokens (numbers, durations, hex/UUIDs, IPv4 addresses, quoted strings) with `<*>` on the first line
  (capped at 200 bytes). Patterns are counted per `(service, pattern)` up to 500 distinct patterns (oldest beyond
  500 are counted in `other_count`), sorted by count descending, with the newest sample, max severity, and
  first/last timestamps.

- **D19** When querying a single trace (`devour spans --trace <id> --json`, `GET /api/spans?trace=<id>`, or MCP
  `get_trace`), the response includes `critical_path`: the spans that determined the root span's total duration,
  each with its blocking `self_ns` and percentage `share`. The sum of `self_ns` across `critical_path` equals
  the root span's duration.

- **D20** `devour export --day <YYYY-MM-DD> [--signal logs|spans|all] [--service <name>] [--env <name>]` streams
  one UTC day of stored logs and/or spans to stdout as NDJSON (one JSON object per line, oldest batch to newest),
  reading one batch at a time (D5) while `devour serve` may be writing (D1). When `--signal all`, each line is
  tagged with `"signal":"log"` or `"signal":"span"`. Unreadable batches are skipped, counted on stderr, and set
  exit code 1.

- **D21** Service Level Objectives (`"slos"` in `uptime.json`, up to 32 rules) define a `service`, optional
  `environment`, `target_percent` (strictly between 0 and 100), `window_days` (1 to 30, default 30), and optional
  `latency_ms` (>= 1; availability when omitted). `devour slo --uptime <file> [--json]` evaluates each SLO from
  stored `batch_note` tallies (S12), reporting `good`, `total`, `sli_percent`, `budget_remaining_percent`, and
  `burn_rate`. Exits with code 3 when any SLO has exhausted its error budget (`budget_remaining_percent < 0`).

- **D22** Structured trace search on `devour spans`: `--child <text>` keeps only spans that have at least one
  descendant span (direct child or deeper, walking `parent_id` up to depth 64) in the same trace whose name or
  service contains `<text>`; `--child-error yes` keeps only spans that have at least one failed descendant span
  in the same trace. Both flags can be combined with any other `devour spans` filter (e.g. `--contains checkout
  --child postgres --child-error yes`).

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

### Terminal (`devour tui`)

- **T1** It only reads, from `--data-dir`, and works while `serve` writes (D1). Several may run.
- **T2** Views: logs, spans, metrics, uptime, services (D12) and errors (K5). Logs and spans show the 500
  matches received last, newest at the bottom, and say when there are older ones. An entry can be opened
  whole, and from there its trace: spans as a tree with time bars, then its logs.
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
- **T12** From 100 columns and 20 rows there are two charts above the list: all services as lanes (T16), and
  the amount of data over time. From 34 rows the selected entry shows below. Smaller screens have only the
  list.
- **T13** Tab and the left arrow go to the lanes. `l` picks the log level, `t` the time range, `m` what the
  lanes measure, space stops a moving list, and `f` on a row of an entry shows only data with the same
  value. Active filters are always written at the top, and Esc removes them one by one.
- **T14** The mouse selects, opens (second click) and scrolls. `--no-mouse` leaves it to the terminal.
- **T15** From 26 rows the chart of the spans view is the lens (D13), with one sentence that compares the
  last fifth of the time with what came before.
- **T16** A lane is as long as its value (p95, part failed, requests, or error logs). The best is white with
  a star, and a dotted line marks its place. The best is the smallest value, or the largest for requests;
  equal values share it. A service without a value has no lane. The number is always written beside it. Bars
  of time that are not complete are not drawn, and a long empty time before the first data is cut.

- **T17** `v` goes through the environments that sent something, and all of them. The chosen one holds in every view
  except uptime, and is written at the top like other filters (T13).
- **T18** The charts over time mark each deploy (D15) of what is shown with a line and the version, and the views of
  services and of one entry name the version.
- **T19** Enter on a service opens it in detail (D16): how it does, its requests over time with its deploys (from 30
  rows), its operations and its calls. It stays live, and counts again less often when that takes long. `t` and `v`
  work there too. Enter on an operation or a call shows its spans; Enter on the first line shows all its spans.

### HTTP JSON API (`devour web`)

Read-only HTTP JSON API so users can process data or build their own frontend. Devour itself focuses on the terminal
UI (`devour tui`), CLI (`--json`), and MCP (`devour mcp`).

- **B1** A separate program that only reads `--data-dir` (D1), so a search over HTTP never holds up
  `serve`. It listens only on 127.0.0.1 (default port 4319) and has no login: anyone who can use the machine
  can read the data. Use an SSH tunnel or a reverse proxy with authentication from elsewhere.
- **B2** By default, other sites in the same browser cannot read data: a `Host` other than `localhost`,
  `127.0.0.1` or `[::1]` gets 403, and so does an API request that the browser says comes from another site
  (`Sec-Fetch-Site`). There are no CORS headers, and only `GET` and `HEAD` are allowed.
  With `--api-key-hash <sha256>` (from `devour key`), every `GET`/`HEAD` request must send
  `Authorization: Bearer <key>` matching the hash in constant time, or get 401.
  With `--cors-origin <origin>` (an exact `http://` or `https://` origin, never `*`; refused without
  `--api-key-hash`), requests whose `Origin` matches are allowed across origins (including `OPTIONS`
  preflight returning 204) with `Access-Control-Allow-Origin` and `Vary: Origin`.
- **B3** Every response carries `Content-Security-Policy: default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-origin`,
  and `Cache-Control: no-store`.
- **B4** The API is `GET /api/{services,service,deploys,errors,patterns,lens,story,logs,spans,series,uptime,status,state,events}`.
  `logs`, `spans`, `service`, `deploys`, `errors` and `uptime` equal `--json` (D1 to D6, D14 to D16, K1).
  All telemetry and error endpoints accept `env` (D14); `/api/service` requires `service`; `/api/errors`
  accepts `all=yes|no`. A wrong, unknown or repeated parameter gets 400 with a reason. `limit` is 1 to 1,000
  (default 200), and a list is at most 4 MiB. A search stops after 3 seconds between two batches, and marks
  `stopped_early: true`. Up to `--threads` requests (1 to 8, default 4) are answered concurrently across
  independent listener threads; all threads drain on `SIGINT`/`SIGTERM` or if any thread fails.
- **B6** `/api/state` reflects newly stored data as soon as it is on disk so clients can poll cheaply.
- **B7** A folder that does not exist counts as empty.
- **B8** `GET /api/status` returns a minimal public uptime summary (`overall`, `checks` with `name`, `state`,
  `uptime_24h`, `uptime_30d`, `active_incidents`, `updated_ms`) with no internal URLs, reasons, logs, traces,
  or alert rules.
- **B9** `GET /api/events` long-polls for newly stored telemetry batches: accepts optional `after=<day>/<id>`
  and `wait_ms=<0..=15000>` (default `5000`). Checks disk every 100 ms and returns `200 OK` JSON
  (`changed`, `newest`, `days`, `now_ms`) immediately when `newest` differs from `after`, or after `wait_ms`
  with `changed: false`.

### MCP (`devour mcp`)

The tools are `list_errors`, `list_error_groups`, `list_services`, `get_service`, `search_logs`,
`list_log_patterns`, `search_traces`, `get_trace`, `list_metrics`, `get_metric`, `list_deploys`,
`uptime_status` and `list_incidents`.

- **M1** A separate program that the client starts, over stdin and stdout by default, or over Streamable
  HTTP (`POST /mcp` on `127.0.0.1`) when `--port <number>` is given (with `--threads 1..=8`, default 4,
  and optional `--api-key-hash` + loopback `Host` guard like B2). It writes no file and reads only the
  `--data-dir` given at the start; no tool can choose another. On stdio, stdout holds only MCP.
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
  SHA-256 in the list of the release, and it must match. This protects against damage, not against somebody who can change
  the release.
- **V3** The new program is run once before it is used, and must say the expected version. If anything fails, the old one
  is unchanged and nothing is left behind.
- **V4** The old program is kept as `<name>.old`, and the new one takes its place in one step, so there is a program at every
  moment. A running `serve` goes on with the old one until it is restarted. `release/install.sh` obeys V2 and V3 too.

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
  settings file are refused, so that a typing error is not ignored.
- **C13** At most 50 alerts, with names unique among alerts and checks. `within_seconds` is 10 to 3,600
  (default 300) and at least `every_seconds` (default 10, limits of C1). `fail_after` and `recover_after`
  follow C3 (default 1). A log rule needs `at_least` of 1 or more; a metric rule needs exactly one of `above`
  and `below`. Fields that do not belong to the kind of rule are refused.
- **C14** `tcp` and `certificate` need a valid host name or IP address, and a port of 1 to 65,535.
  `days_left` is 1 to 365. The `id` of a heartbeat is unique and has 1 to 64 lowercase letters, digits, `-` or
  `_`. A heartbeat needs `every_seconds`, 60 seconds to 40 days; `grace_seconds` is 0 to 7 days (default 300),
  and its `fail_after` is 1 by default. The default interval is an hour for `certificate` and a minute for the
  others. Fields that do not belong to the kind of check are refused.
- **C15** `--listen` may be given up to 4 times. Without it: `127.0.0.1:4318` and `127.0.0.1:4317`. H5 holds
  for each. If an address is in use, `serve` stops and names it.
- **C16** At most 50 `scrape` targets: a unique `name` (C12), a `url` like a check, `every_seconds` 5 to 3,600
  (default 15), `timeout_ms` less than that (default 10 seconds, or half the interval if shorter), at most 20
  `labels`, and `bearer` for a key. Private addresses, including this machine, need
  `allow_private_addresses`.
- **C17** An alert can use `requests` (W9), with exactly one of `above` and `below`, or `errors: "new"` (W10).
  It has at most one of `metric`, `requests` and `errors`. `at_least` for `requests` is 1 to 1,000,000.
- **C18** `notify` lists at most 10 destinations. Each has a `type` and a unique `name` (C12; by default its type).
  `json`, `slack`, `discord` and `teams` need a `url`. `telegram` needs `token` and `chat`, and `pagerduty` a `key`; both
  may have a `url` for another server. `email` needs `server` (`host:port`), `from` and `to` (at most 20 addresses), and may
  have `user` and `password`, which go together. `tls` is `implicit`, `starttls` or `off`. `off` is only allowed without a password, and with
  `allow_private_addresses`. URLs obey the rule for webhooks in C12. Fields that do not belong to the type are refused.
  `webhook` is a shorter way to write one `json`, `slack` or `discord` destination.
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
and longer requests. V1 and V3 are not built yet (batch-level tail-aware sampling is built in H20).

- **V1** A streamed request is an ordinary span with attributes: time to the first byte or token, length of
  the stream, bytes and tokens sent, final status. State for each open stream has a fixed size, and the
  number followed is limited; the rest is counted.
- **V2** Tail sampling (optional): failed and slow spans are always kept, others are sampled to stay under a
  limit. Request, error and latency counts stay exact (I8).
- **V3** The cardinality of attributes and labels is limited for each key and in total. Values beyond it are
  joined as `__overflow__` and counted.
- **V4** Throughput: at least 10,000 spans a second on 1 vCPU within P1. This is a target, to be confirmed on
  users' servers.

## 12. Liveness and timeliness

- **L1** After clients stop sending, the queue and the writer become empty: every accepted batch is stored,
  dropped (`drop_oldest`), or lost in a crash. Assumes a fair writer.
- **L2** Every call to the outside has a timeout: checks, SQLite, fsync, notices, the network. A timeout gives
  a classified error and never hangs. An `fsync` stuck in the kernel cannot be cancelled, so past C6 the
  writer is reported as `Stalled`. There is no second writer thread, and nothing waits for the writer except
  shutdown, which has a deadline (E4).
- **L3** A `Down` notice is sent at most `fail_threshold × interval + timeout + 10 seconds` after an outage
  begins, if the destination answers and no other notice waits for it. An email may take 30 seconds.
- **L4** If storage hangs, ingest falls back to the policy of the queue, waits for nothing without a limit,
  and recovers by itself when storage returns, without leaking memory, files or tasks.
- **L5** Retention runs at the start and at the first attempt to write on each new UTC day, before that day is
  written. So a full disk can free itself, and the number of partitions up to today never exceeds
  `retention_days`, except those that could not be deleted (R8). A stuck deletion is reported as `Stalled`
  (L2), and stops between two days once shutdown begins (E4).
- **L6** An alert is sent at most `fail_after × every_seconds` after the data that violates it was received,
  plus the time to store and read it (W5) and to send. Assumes that reading keeps up, and L3. A late
  heartbeat is known within one second of its deadline (U11).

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
- **E5** Restart: an open incident is restored from `uptime.db`. There is no second `Down`, and `Recovered`
  names the original `down_since`. Counts that had not reached their threshold begin again. Unsent notices
  are sent. The incident of a check that is no longer in the settings is closed without a notice.
- **E6** DNS or the network fails during a check: it counts as `Failed` and never crashes the checker. So if
  Devour's own network is down, every check fails.

## 14. What checks what

See [docs/VERIFICATION.md](docs/VERIFICATION.md).
