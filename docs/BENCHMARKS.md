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
| Size of the program | 7.4 MB | 115 MB | 25 MB | 523 MB | 114 MB |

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

| Size of the release | 0.1.2 | 0.1.3 |
|---|---|---|
| Linux x86-64 | 7,216,640 bytes | 7,391,456 bytes (+2.4%) |
| Linux arm64 | 6,206,896 bytes | 6,322,960 bytes (+1.9%) |
| macOS arm64 | 6,579,071 bytes | 6,647,327 bytes (+1.0%) |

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
