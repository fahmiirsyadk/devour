# LogsQL in Devour

`devour query` speaks LogsQL, the language of VictoriaLogs (SPEC Y1–Y14). The lists here come from the source of VictoriaLogs
v1.57.0. What is not supported is refused with its name.

```bash
devour query '_time:1h error'
devour query 'service:shop status:>=500 | stats by (path) count() as n | sort by (n desc)'
```

The same is at `GET /api/query?query=...` and in the MCP tool `query_logs`.

## The language

| | Supported | Refused |
|---|---|---|
| Filters | words, phrases, `prefix*`, `*part*`, `=exact`, `="prefix"*`, `field:`, `field*:`, `""`, `*`, `and`, `or`, `not`, `i()`, `in()`, `contains_any()`, `contains_all()`, all three also with a query inside, `contains_common_case()`, `equals_common_case()`, `contains_string()`, `eq_string()`, `seq()`, `~"regex"`, `>` `>=` `<` `<=`, `range()`, `string_range()`, `len_range()`, `ipv4_range()`, `ipv6_range()`, `pattern_match()` in its 4 forms, `json_array_contains_any()`, `eq_field()`, `le_field()`, `lt_field()`, `_time:`, `day_range`, `week_range`, `offset`, `{stream}` | `value_type`, `_stream_id` |
| Pipes | `fields`, `delete`, `copy`, `rename`, `filter`, `limit`, `offset`, `sort`, `first`, `last`, `uniq`, `top`, `stats`, `running_stats`, `total_stats`, `facets`, `field_names`, `field_values`, `len`, `drop_empty_fields`, `extract`, `extract_regexp`, `format`, `math`, `replace`, `replace_regexp`, `unpack_json`, `unpack_logfmt`, `unpack_syslog`, `unpack_words`, `split`, `unroll`, `pack_json`, `pack_logfmt`, `collapse_nums`, `decolorize`, `coalesce`, `hash`, `json_array_len`, `json_array_concat`, `time_add`, `join`, `union`, `stream_context`, `set_stream_fields`, `sample`, `generate_sequence`, with their other names | `block_stats`, `blocks_count`, `query_stats` |
| `stats` | `count`, `count_empty`, `count_uniq`, `count_uniq_hash`, `sum`, `sum_len`, `avg`, `min`, `max`, `median`, `quantile`, `stddev`, `any`, `values`, `uniq_values`, `rate`, `rate_sum`, `field_min`, `field_max`, `row_any`, `row_min`, `row_max`, `json_values`, `histogram`, with `if (...)` and `switch (...)`, and groups by time, size and network | |
| `options(...)` | `global_filter`, `time_offset`; `concurrency`, `parallel_readers` and `allow_partial_response` change nothing | `ignore_global_time_filter`, and a query inside `global_filter` |

What is refused is about storage details, except for the last two.

## Where the answers differ on purpose

Compared with LogsQL in VictoriaLogs, where the language comes from:

- `sort` orders durations and sizes by their value. VictoriaLogs does so only with `limit`, and else puts `1h5m` before `20ms`.
- `quantile` and `median` are exact. VictoriaLogs estimates from 10,000 values.
- `sum`, `avg` and `stddev` always understand `1.5s` and `10KB`. In VictoriaLogs that depends on how the logs are grouped.
- `field_names` counts exactly, and there is no `_stream_id`.
- `sample` and `rand()` choose by a hash of the time and message of a log, not by chance.
- `time_window` of `stream_context` holds around every match. VictoriaLogs applies it before the first and after the last one.
- A stream is told by its labels, and the line `---` between parts has no `_stream_id`.
- `unpack_syslog` without `offset` takes times without a zone as UTC.
- Without a zone, times are UTC, not that of the server.
- A log without a message has an empty `_msg`, not a text that says so.
- `sort` needs its fields.
- `keep_original_fields` and `skip_empty_results` keep the value of the same log. VictoriaLogs can keep that of the log before
  it, when both have the same text to take apart.
- `math` writes `0`, never `-0`, and `format` refuses a way of writing that it does not know.
- What needs more than 64 MiB (16 MiB over HTTP and MCP) is refused.
