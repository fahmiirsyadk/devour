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
| Size of the program | 8.9 MB | 115 MB | 25 MB | 523 MB | 114 MB |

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
