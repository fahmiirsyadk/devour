# Benchmarks

## Taking in a million spans

One laptop (Intel Core i3-1315U, 40 GB of memory, WD SN740 NVMe, ext4, Ubuntu 26.10) on mains power, one program at a
time with its default settings, 8 clients on the same machine, 512 spans in each request. Measured on 25 December 2026:
averages of two runs in turns, and of seven for Devour, five of them just before.

| | Devour | Grafana Tempo 3.1.2 | VictoriaTraces 0.13.0 | OpenObserve 1.3.0 | Jaeger 2.23.0 (Badger) |
|---|---|---|---|---|---|
| Spans per second | 603,000 | 164,000 | 135,000 | 105,000 | 9,600 |
| Slowest and fastest run | 535,000–687,000 | 160,000–167,000 | 134,000–137,000 | 100,000–111,000 | 9,500–9,600 |
| Until the last span is found | < 0.1 s | < 0.1 s | 20 s | < 0.1 s | 1.5 s |
| Finding one trace | 2.4 ms (`devour web`) / 10.6 ms (CLI) | 230 ms (137–322) | 11 ms | 371 ms | 3.2 ms |
| Peak memory, without file cache | 10 MiB | 1,956 MiB | 534 MiB | 1,224 MiB | 1,323 MiB |
| CPU for each span | 4.5 µs | 76 µs | 52 µs | 61 µs | 245 µs |
| Disk for each span | 49 bytes | 139–223 bytes | 61 bytes | 170–213 bytes | 360 bytes |
| Size of the program (0.2.1) | 8.8 MB | 115 MB | 25 MB | 523 MB | 114 MB |

How to read it:

- Devour covers secrets, as it does by default. An earlier version took in 802,000 spans a second without that, and 653,000
  with it.
- The laptop was running a desktop meanwhile, so the runs of Devour differ by up to 28%.
- Tempo ran without its default limit of 15 MB a second for each user, because that limit would have decided the result.
- OpenObserve searched the last hour. All five servers are measured from a running HTTP server (`devour web` with its
  bounded 16 MiB trace filter cache for Devour, ~2.4 ms median on 500k Protobuf spans / 100k traces; cold CLI `devour spans --trace` is ~10.6 ms).
- Disk use of Tempo and OpenObserve depends on how much they had merged when they were stopped.
- The other programs have features that Devour lacks, such as dashboards.

### Reduced power

On battery Devour took in 458,000 spans a second (425,000–486,000, three runs), and Tempo 119,000 (116,000–125,000, three
runs).

### Effect of new features

Alternating runs, four each and on mains power if nothing else is said. The rows were measured with different loads and
cannot be compared with each other. The differences are within the variation between runs:

| Change | Before | After |
|---|---|---|
| gRPC and error groups | 572,000 | 590,000 |
| Limit for bytes in memory (on battery, eleven runs each) | 708,000 | 677,000, with the same CPU for each span |
| Environments and versions | 602,000 | 603,000, with 2% more CPU for each span. The spans named neither |

### More than fits

64 clients that send 1,920 random bodies of 4 MiB as fast as they can: at most 87 MiB of resident memory with the default
`--memory 64`. The version before that limit reached 373 MiB after 256 of them.

## Small load

Five services that each send 200 spans once a second, for 20 seconds: 2.0% to 2.2% of one core and at most 15.7 MiB (16.5 MB) of resident
memory. Without traffic: 0% over 10 seconds.

## Reading

A million spans of five services in 1,953 requests, on battery, median of 5 to 9 runs, each with the start of the program
(6 ms):

| Question | Time | Before |
|---|---|---|
| One trace | 18 ms | 21–26 ms |
| The last 50 spans | 14 ms | 13–15 ms |
| All services | 25–32 ms | the same |
| One service in detail, 208,000 spans | 405 ms | 768 ms |
| A text that no span has | 1.6 s | 2.9 s |

Before, an entry was made of each span and then left out, and the notes were read again for each batch.

### The service map

The released programs of 0.2.0 and 0.2.1 for Linux x86-64 in turns, on 31 December 2026: medians of five, with other programs
running, so the times vary by a third. Except for the new names, the maps are the same.

| Stored | 0.2.0 | 0.2.1 | Peak memory of 0.2.0 | Of 0.2.1 |
|---|---|---|---|---|
| 13 minutes of the demo shop: small requests in JSON | 4.3 s | 1.2 s | 19 MiB | 13 MiB |
| 199,680 spans in 390 requests in Protobuf | 2.9 s | 0.86 s | 50 MiB | 27 MiB |

Before, each batch took two searches of its own, and each span became an entry with all its text and attributes.

## Counting logs

The same laptop, on mains power, on 29 December 2026, with its processor held at 1.2 GHz by the system (it can reach 4.5), so all
times are longer than usual. Devour is the version after 0.1.3, with columns (S14). The files are on the NVMe disk.

### Half a million logs

500,000 different logs of one service with five attributes, as OTLP Protobuf in 500 requests from 8 clients. Median of five runs.

| | Devour |
|---|---|
| Taking them all in | 1.14 s (1.00–1.21) |
| CPU for each log | 12 µs |
| Peak memory while taking in, without file cache | 14 MiB |
| Disk for each log | 49 bytes |

One question over HTTP on a new connection, for all of them. Cold is the first question after a start, with the files out of the
page cache:

| Question | Devour, cold | Devour, warm |
|---|---|---|
| All | 1.6 ms | 1.4 ms |
| By method | 1.9 ms | 1.5 ms |
| By status | 1.7 ms | 1.7 ms |
| By status and method | 6.2 ms | 3.5 ms |
| By path, of which there are 10,000 | 15 ms | 13 ms |
| Sum of bytes | 1.7 ms | 1.5 ms |
| Status 404 | 1.7 ms | 1.5 ms |
| Status 400 to 599 | 1.8 ms | 1.7 ms |
| Bytes from 10,000 to 20,000 | 5.3 ms | 2.0 ms |
| A word in most logs | 1.9 ms | 1.5 ms |
| A path in the text of few logs | 6.6 ms | 2.8 ms |
| One of 10,000 paths | 5.8 ms | 2.3 ms |
| One of 65,536 addresses | 5.2 ms | 2.5 ms |
| A word in no log | 1.6 ms | 1.5 ms |

- A request that does nothing takes 0.8 ms on a new connection, which is most of *All* and *A word in no log*.
- The disk needs 2.5 ms for the first 4 KiB after it slept. That is much of the cold times over 4 ms.
- *By path* gives the 500 largest and how many there are.

### Queries in LogsQL

`GET /api/query` of `devour web` (Y9), over the same half a million logs. Warm, the median of five, in milliseconds, with the processor at 1.2 GHz, on 29 December 2026. A second round differed by up
to a third.

| Query | Devour |
|---|---|
| `* \| count() n` | 1.7 |
| `GET \| count() n` | 1.9 |
| `nosuchterm \| count() n` | 1.8 |
| `http.response.status_code:>=500 \| count() n` | 1.6 |
| `* \| stats by (http.request.method) count() n` | 2.0 |
| `* \| stats by (http.response.status_code) count() n, sum(bytes) s, max(bytes) m` | 4.7 |
| `* \| stats by (_time:1m) count() n` | 1.7 |
| `~"/product/77[0-9]+ 5" \| count() n` | 43 |
| `* \| stats quantile(0.95, bytes) p` | 74 |
| `* \| top 5 by (url.path)` | 24 |
| `* \| uniq by (client.address) \| count() n` | 75 |
| `url.path:="/product/7700" \| sort by (_time desc) limit 20` | 45 |
| `"/product/7700" \| limit 20` | 18 |
| `* \| sort by (bytes desc) limit 10` | 59 |
| `i(get) bytes:range(100,200) \| count() n` | 2.6 |
| `* \| stats count_uniq(url.path) n` | 14 |
| `* \| extract "<m> <path> <code> in <ms> ms" \| stats by (m) count() n, max(ms) x` | 274 |
| `* \| extract_regexp "in (?P<ms>[0-9]+) ms" \| stats avg(ms) a` | 436 |
| `* \| math bytes / 1KB as kb \| stats max(kb) m, sum(kb) s` | 150 |
| `* \| format "<http.request.method> <url.path>" as f \| stats count_uniq(f) n` | 170 |
| `* \| replace ("/product/", "") at url.path \| stats count_uniq(url.path) n` | 142 |
| `* \| collapse_nums \| stats by (_msg) count() n` | 122 |
| `* \| unpack_words as w \| unroll w \| top 3 by (w)` | 1,427 |
| `http.response.status_code:=503 \| extract "in <ms> ms" \| sort by (_time desc) limit 10 \| fields ms` | 28 |

- Without columns these queries took 80 to 1,300 ms, and what [LIMITATIONS.md](LIMITATIONS.md) names still does.
- Larger data was not measured this way.

The pipes, functions and queries inside a query that came last (Y11–Y14), measured in the same way on the same day:

| Query | Devour |
|---|---|
| `* \| stats by (http.request.method) count() n \| total_stats sum(n) t` | 1.6 |
| `* \| stats by (_time:1m) count() n \| running_stats sum(n) t \| fields _time, t` | 1.9 |
| `_msg:pattern_match("in <N> ms") \| count() n` | 48 |
| `* \| stats by (http.request.method) json_values(bytes) sort by (bytes desc) limit 3 v` | 66 |
| `url.path:in(http.response.status_code:=503 \| fields url.path) \| count() n` | 37 |
| `* \| stats by (http.request.method) field_max(bytes, bytes) r` | 52 |
| `* \| join by (http.request.method) (* \| stats by (http.request.method) count() total) \| stats by (total) count() n` | 115 |
| `* \| stats histogram(bytes) h` | 60 |
| `"/product/7700" \| stream_context before 2 after 2 \| count() n` | 433 |
| `http.response.status_code:=503 \| union (http.response.status_code:=404) \| count() n` | 39 |
| `* \| set_stream_fields http.request.method \| stats by (_stream) count() n` | 472 |
| `* \| facets max_values_per_field 100 \| filter field_name:http.request.method` | 641 |
| `* \| sample 10 \| stats by (http.request.method) count() n \| count() m` | 475 |
| `* \| generate_sequence 100000 \| count() n` | 64 |
| `http.response.status_code:=503 \| running_stats by (http.request.method) count() n \| stats max(n) m` | 316 |

- What needs the time of each log, or all its fields, is not told by the columns and is slower: `facets`,
  `sample`, `running_stats` over logs, and the logs around a match.

### Taking in JSON lines, bulk and syslog

150,000 logs of about 250 bytes by JSON lines and again by bulk, then 100,000 syslog messages on one TCP connection, on
29 December 2026. **Rough numbers:** other programs were busy on the machine, so they are only a rough guide.

| | Devour |
|---|---|
| JSON lines | 94,000 a second, 3.5 s of CPU |
| Elasticsearch bulk | 76,000 a second, 3.9 s |
| Syslog on one connection | 66,000 a second, 2.0 s |
| Peak memory | 21 MB |
| Disk | 15 MB |

### Twenty million logs, and logs that come meanwhile

| Question, warm | Devour, 20 million | Devour, live |
|---|---|---|
| All | 4.8 ms | 3.9 ms |
| By method | 5.0 ms | 5.3 ms |
| By status | 6.0 ms | 5.3 ms |
| By status and method | 39 ms | 8.1 ms |
| By path | 129 ms | 22 ms |
| Sum of bytes | 5.1 ms | 4.9 ms |
| Status 404 | 6.0 ms | 4.9 ms |
| Bytes from 10,000 to 20,000 | 20 ms | 6.3 ms |
| A word in most logs | 5.8 ms | 4.2 ms |
| A path in the text of few logs | 35 ms | 6.3 ms |
| One of 10,000 paths | 23 ms | 5.5 ms |
| One of 65,536 addresses | 25 ms | 7.1 ms |
| A path, by status | 33 ms | 7.4 ms |
| A word in no log | 5.4 ms | 2.9 ms |

One run of each. *Live* is 10,000 logs a second for 20 seconds on top of two million, with ten questions a second. Meanwhile Devour
used 14% of one core.

- Taking in twenty million took about 50 seconds. The questions came 100 seconds later, because the columns had to catch up.
  Before they have, the rest is counted from the batches: an earlier build needed 0.3 to 1.4 seconds for the same questions
  twelve seconds after five million logs.

### What the columns cost `serve`

| | Without | With |
|---|---|---|
| CPU at 10,000 logs a second | 7% of one core | 11% to 14% |
| Highest memory at 10,000 logs a second, with file pages | 15 MB | 18 to 20 MB |
| CPU without new logs | 0.15% of one core | 0.15% |
| Disk for each log | 33 bytes | 49 bytes |

- After per-column raw DEFLATE level 1 was added to `.columns` (S15, Blood 0.0.26), the `.columns` file on `checks shop`
  (8,050 logs) shrank from 216,050 bytes (26.8 bytes/log) to 64,960 bytes (8.1 bytes/log, −70%). The 500,000-log table above
  has not been re-measured yet.

## 0.1.3 beside 0.1.2

Measured on 28 December 2026 on the same laptop, in turns, on mains power. Both were built the same way, against glibc.
The data is 500,000 spans and 204,800 logs.

| | 0.1.2 | 0.1.3 |
|---|---|---|
| Spans per second, Protobuf, four runs | 1,244,000 | 1,316,000 |
| CPU for each span, Protobuf, 14 pairs | 1.73 µs | 1.82 µs (median of pairs +2%) |
| CPU for each log, JSON, 14 pairs | 2.86 µs | 2.74 µs (median of pairs −6%) |
| The same with one alert | 2.73 µs | 2.59 µs (median of pairs −6%) |
| Peak memory at full speed | 19.2 MiB | 18.7 MiB |
| Peak memory at 1,000 spans a second | 13.1 MiB | 13.3 MiB |
| Peak memory of `devour tui` while data arrives | 13.1 MiB | 13.3 MiB |
| Peak memory of `devour web` after every page | 26.8 MiB | 15.6 MiB |
| One trace, `devour web` | 2.7 ms | 1.6 ms |
| The last 50 spans, CLI | 9.6 ms | 7.8 ms |
| The last 50 logs, CLI | 6.8 ms | 7.5 ms (median of pairs −2%) |
| All services, CLI | 14.0 ms | 5.7 ms |
| One service in detail, CLI | 14.5 ms | 4.9 ms |
| Deploys, CLI | 13.1 ms | 6.7 ms |
| A text that no span has, CLI | 106 ms | 95 ms |
| `devour errors`, one error through two services | 3.2 ms, 8.9 MiB | 5.8 ms, 10.0 MiB |
| `devour errors`, 45 groups with equal words | 3.3 ms, 9.0 MiB | 21 ms, 12.0 MiB |

- Differences in CPU below 8% are within the variation between runs. The spans here are small, so do not compare them
  with the first table.
- `devour errors` takes longer because it now follows each error through its trace (K7).
- Reading became faster and lighter because opening a day no longer reads whole tables (D17).

The released programs on the machines of GitHub, while logs pour in as fast as they can, three runs each:

| | 0.1.2 | 0.1.3 |
|---|---|---|
| Linux x86-64: logs per second | 508,000 | 499,000 |
| CPU for each log | 4.5 µs | 4.4 µs |
| CPU for each log, with an alert | 6.9 µs | 6.5 µs |
| Peak memory | 22 to 26 MiB | 17 MiB |
| Peak memory, with an alert | 25 to 30 MiB | 20 to 21 MiB |
| Linux arm64: logs per second | 753,000 | 751,000 |
| CPU for each log | 3.4 µs | 3.4 µs |
| CPU for each log, with an alert | 5.1 µs | 5.1 µs |
| Peak memory | 21 MiB | 12 MiB |
| Peak memory, with an alert | 31 MiB | 15 MiB |

| Size of the release | 0.1.2 | 0.1.3 | 0.2.0 | 0.2.1 |
|---|---|---|---|---|
| Linux x86-64 | 7,216,640 bytes | 7,391,456 bytes (+2.4%) | 8,817,536 bytes (+19.3%) | 8,815,680 bytes |
| Linux arm64 | 6,206,896 bytes | 6,322,960 bytes (+1.9%) | 7,528,872 bytes (+19.1%) | 7,527,208 bytes |
| macOS arm64 | 6,579,071 bytes | 6,647,327 bytes (+1.0%) | 7,903,823 bytes (+18.9%) | 7,903,855 bytes |

## Size of the program

`--strip-blame` removes the names of functions from crash messages while keeping all checks (about 20% smaller, with no
speed loss). To learn where a crash happened, build the same commit without it. LTO does not make it smaller; `bsqlite`
takes about 3.5 MB.

## Static release build (musl)

Measured on the same laptop with `BLOOD_CPU=generic` and `x86_64-unknown-linux-musl` (reusing deflate compress and
inflate scratch buffers):

- **Ingest:** ~588,000 spans/s (4.7 µs CPU per span, 17 MiB peak memory), vs ~720,000 spans/s on glibc.
- **Reads (1M spans, 3 alternating runs):** `service` detail 527 ms (vs 435 ms glibc), full-scan `--contains` 1,919 ms
  (vs 1,483 ms glibc), `services` 44 ms, last 50 spans 25 ms.

## What makes it fast

DEFLATE level 1 before the queue, several server threads, pages of 16 KiB with a cache of 2 MB, one statement for all
rows, and bodies lent to SQLite without a copy.

The scripts for the comparison with other programs are not part of the repository.
