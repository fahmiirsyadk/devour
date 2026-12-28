# Verification

`blood/scripts/check.sh` runs everything: the tests of each package, then `checks/`, a program that tests the finished
binary from outside, through sockets, pipes and a terminal. It needs `strace`, `openssl`, `curl` and user namespaces.

IDs refer to [SPEC.md](../SPEC.md). Results marked † come from an earlier comparison with the official OpenTelemetry libraries,
which is not part of the current test suite.

| Properties | How they are checked |
|---|---|
| Design of the ingest path, L1 | `verify`: 3,100 states for each queue policy, safety and liveness. Only for capacity 2, batches of 2 and 7 batches, and without time limits |
| Q1–Q4, I1–I5, writer | simulation from 2,000 seeds and all short orders, with a separate checker; planted bugs are caught |
| Q5, H18, C19 | 600 random runs of batches of every size against plain lists, where planted bugs are caught; bodies over HTTP and gRPC cut at every place give back all they had; 40 clients at once with bodies of 4 MiB against the binary, while a small request still gets in (`checks server`) |
| Queue and writer task | real threads, and 60 seeds of random pauses with virtual time in the VM |
| S1–S6, I7 | power cuts and I/O errors at every step on a simulated disk; 50 SIGKILLs of a writer and the order of fsync under strace, where a writer with a planted bug is caught (`checks power`); 25 SIGKILLs of `serve` under load (`checks storage`). SQLite's own shell also judges if it is installed |
| S7, S8 | content of every size and kind comes back the same; files of version 1 are taken over |
| S9 | a filter never skips a batch that holds the trace, also in files of mixed versions; searches equal the official library † |
| S11, S12, D11, D12 | 120 random searches equal filtering all data by hand, and every number of a service equals a count from the raw spans and logs (`checks search`); random damage to notes; upgrade from version 4; eight planted bugs are caught |
| S13, D14 | the same random searches also by environment; notes with several environments and versions against a count by hand; notes and partitions of schema 5 are read, and never skipped because of an environment |
| D15 | 500 random orders of versions against going back through everything for each moment; every limit between worse, slower and the same; the binary with a version that fails in one of two environments (`checks search`) |
| D16, T19 | 200 random runs of the grouping against a count by hand, also with more names than are kept, where planted bugs are caught; how each sort of span is named; the binary with random spans of ten sorts, two services and two environments against what was sent (`checks search`); the page at every size with random keys and clicks, and in a real terminal (`checks tui`). Attributes are those of the OpenTelemetry conventions, not recorded from real libraries |
| W11 | alerts on logs and requests of one environment, while the other fails (`checks search`) |
| D1–D4 | thousands of random logs and spans, Protobuf and JSON, read back and compared with the official library †; random damage |
| D7–D10, S10 | about 7,300 random metric points of every type equal the official library †; rates computed separately; no rate after a restart or a fall; partitions of version 3 are read and upgraded |
| H1–H9, C7–C11, E4 | seven groups of cases over real sockets: protocol, slow, lost and many clients, large bodies, shutdown, wrong settings (`checks server`); single helper or primary thread failure stopping all threads cleanly (`aingest/server_tests.blood`); no difference in verdict from the official library on 180,000 messages † |
| H11–H15, C15 | a simulated client that cuts bytes at every place, time limits, and 3,000 damaged bodies; `curl` against the binary: 40 calls at once, 6 bodies of 2.5 MB on one connection, remote write and Loki, all read back (`checks ingest`). Verified end-to-end with OpenTelemetry Collector 0.167.0, Prometheus 3.17.0 (`remote_write`), and Grafana Alloy 1.23.0 (`loki.write`) |
| H16, H17, C16 | 5,000 randomly damaged pages; the binary against a small HTTP server: a good page, a damaged one, a good one again, a dead target beside it, and no secret from a URL shown (`checks ingest`) |
| R1–R5 | all 1,024 sets of 10 days, with every today and small retention; six wrong rules are caught |
| R4–R8, L5, D6 | power cuts and errors at every step of a deletion on a simulated disk; a wrong order is caught; a clock that jumps ten years; reading while 354 days are deleted |
| I1–I5, U4, U7, N1, N3, E5 | 600 random runs with failures, restarts and failing storage, against a separate model; an incident forgotten on purpose is caught; a power cut at every step of storing |
| I1–I4, U4, U7, N1, N8, E5 | every order of observations, storing, sending, lost answers, pauses and sudden ends, in five small sizes (69,522 states in the first one), with the real code and not a copy of it; nine planted bugs are caught (`acore/uptime_model_tests.blood`) |
| K3, D17 | a batch that comes late to the day before; the notes and filters that a search reads are counted, and so are the reads from disk of four commands, where the version from before fails (`checks search`) |
| U1–U3, U6, L2, U7, N1, N2, N4, C12 | a simulated HTTP client (including up to 5 HTTP redirects, loop/scheme guards, and zero body leaks in `awatch/probe_tests.blood`), a hanging `uptime.db` write holding notices and recovering (`devour/watch_tests.blood`), and the binary against a real server: redirects, a page that hangs, SIGKILL during an incident, a failing webhook, no secret in output or files (`checks uptime`) |
| U8–U13, H10, C14 | real ports (IPv4 and IPv6 loopback with `allow_private_addresses` guard in `awatch/probe_tests.blood`), the resolver, and `openssl s_server` with valid, ending, expired, future, misnamed and untrusted certificates, TLS 1.2, and a silent server; deadlines of heartbeats against a separate count; the binary with `kill -9` (`checks reach`) |
| N5, N8, N9 | 600 random runs with failures, pauses, restarts and two destinations, where each incident is judged alone by whether there was a moment to tell it; two planted bugs are caught; a file of schema 2 is taken over; the binary with a broken destination beside working ones, pauses over a `kill -9`, and no secret in output or files (`checks notices`) |
| N4, N6, N7, C18 | every wrong setting, without a secret in its message; what each destination gets; a mail conversation cut at every byte and refused at every step; letters inside real TLS from `openssl s_server`, both ways, with an untrusted certificate, without `STARTTLS`, and with a server that speaks too early, where nothing secret is said (`checks notices`); a planted bug is caught |
| W1–W8, C13 | counts of logs against counting every log, across midnight and random restarts; the binary with a real webhook: `kill -9` before and while an alert fires, a failing webhook, no log text sent (`checks alerts`); six planted bugs are caught |
| K1–K7, W9, W10, C17 | windows of requests against counting every request; error groups against a count by hand across midnight, random restarts and damaged batches; 60 errors through two services, followed 16 at once; the binary with repeated `kill -9`, a real webhook, the terminal and MCP (`checks errors`) |
| G1–G6 | about 57,000 secrets in 3,600 random requests: stored content is exactly as expected, and samples are not in the raw files; custom `--secret-name` masking and validation (`aingest/mask_tests.blood`); a 4 MB request made to be slow takes 0.4 s † |
| T1–T18 | screens in 54 sizes without a terminal, attribute search in `/` (`aingest/read_tests.blood`), and the program in a real terminal: new data shows within 0.1 s, text that tries to control the terminal, and the terminal restored after `q`, Ctrl-C and SIGTERM (`checks tui`) |
| B1–B4, B6, B7 | real requests to the binary: other sites and `Host`s are refused, `--api-key-hash` and `--cors-origin` auth/preflight, concurrent `--threads` requests, answers equal `--json` (including `service`, `deploys`, `errors`, `env`), every wrong parameter is named, no file changes (`checks web`) |
| M1–M9 | a simulated client in both ways of speaking MCP over stdio and Streamable HTTP (`POST /mcp` with `--api-key-hash` and 202 notifications): results equal `--json`; 1,500 damaged messages, a 64 MiB line, wrong arguments, no file changes (`checks mcp`). Verified manually with Claude Code 2.1.335 |
| V1–V4 | `devour update` and the installer against releases served on this machine: seven ways to be wrong leave the old program as it was, `--timeout` against a hanging download server, and an update while `serve` runs (`checks update`); an installer that ignores checksums is caught |
| The whole program | damaged storage, an fsync that hangs for 60 s, a 12 MB disk that is really full, retention while reading, one and four threads (`checks storage`); 60 s live soak run (`checks shop` + concurrent `devour web`: 32 MB stored, 150 API requests, flat RSS, zero FD leaks) |

What is not covered is in [LIMITATIONS.md](LIMITATIONS.md).
