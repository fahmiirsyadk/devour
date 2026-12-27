import { useEffect, useMemo, useRef, useState } from 'react';
import { Footer } from '../components/Footer';
import {
  HALF,
  STEPS,
  UPS,
  WEEK,
  WHO,
  startGrin,
  type GrinController,
  type HeartState,
  type RaceState,
} from '../lib/grin';

const CMDS: [string, string, string][] = [
  [
    'install',
    'curl -fsSL https://github.com/fahmiirsyadk/devour/releases/latest/download/install.sh | sh',
    'Single binary for Linux (x86-64, arm64) and macOS (Apple Silicon), verified with SHA-256. No Docker, no dependencies.',
  ],
  ['run', 'devour serve', 'Listens on this computer only, on ports 4317 and 4318.'],
  [
    'send to it',
    'OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318 node app.js',
    'For an app that already uses OpenTelemetry.',
  ],
  ['look', 'devour tui', 'In another terminal, in the same folder.'],
  [
    'agent',
    'claude mcp add devour -- devour mcp --data-dir ~/devour-data',
    'Use the folder where your data is.',
  ],
];

const VIEWS = ['take in', 'find', 'memory', 'size'];
const WORDS = [
  'Taking in 1 million spans.',
  'Finding one trace.',
  'Memory at its peak.',
  'Program on disk.',
];
const UNITS = [' s', ' ms', ' MiB', ' MB'];
const RACE_WHO = ['Devour', 'VictoriaTraces', 'Grafana Tempo', 'OpenObserve', 'Jaeger'];
const RACE_DATA = [
  [1.7, 7.4, 6.1, 9.5, 105],
  [2.4, 11, 230, 371, 3.2],
  [10, 534, 1956, 1224, 1323],
  [6.7, 25, 115, 523, 114],
];

const SAMPLE_LOGS: [string, number, string, string, string?][] = [
  ['14:05:11.123', 9, 'shop', 'order 1042 paid'],
  ['14:05:11.301', 9, 'auth', 'session renewed', 'user=88'],
  ['14:05:11.481', 13, 'mail', 'queue is slow', 'waiting=212'],
  ['14:05:12.007', 17, 'pay', 'card declined', 'order=1043'],
  ['14:05:12.031', 17, 'pay', 'no answer from bank', 'attempt=3'],
  ['14:05:12.044', 9, 'mail', 'receipt sent', 'order=1042'],
];

const SAMPLE_SPANS: [string, string, number, string, string][] = [
  ['14:05:11.402', '-', 629.114, 'shop', 'POST /checkout'],
  ['14:05:11.455', 'ERROR', 551.87, 'pay', 'charge card'],
  ['14:05:11.491', '-', 402.02, 'mail', 'render receipt'],
  ['14:05:11.611', '-', 12.4, 'auth', 'check session'],
];

const DATE_PREFIX = '2026-12-23T';
const levelOf = (n: number) => (n > 16 ? 'ERROR' : n > 12 ? 'WARN' : 'INFO');

export function Home() {
  const calm = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  const [cmdIdx, setCmdIdx] = useState(0);
  const [copyLabel, setCopyLabel] = useState('copy');
  const [day, setDay] = useState(6);
  const [svc, setSvc] = useState(-1);
  const [kind, setKind] = useState(0);
  const [raceView, setRaceView] = useState(0);
  const [raceProgress, setRaceProgress] = useState(calm ? 1 : 0);
  const [paused, setPaused] = useState(false);
  const [wasmFailed, setWasmFailed] = useState(false);
  const [rateText, setRateText] = useState('');
  const [pressedText, setPressedText] = useState('\u00a0');
  const [rungOn, setRungOn] = useState(false);

  const [heartAlive, setHeartAlive] = useState(true);
  const [heartQueue, setHeartQueue] = useState(calm ? 3 : 0);
  const [heartDisk, setHeartDisk] = useState(31);
  const [killMsg, setKillMsg] = useState('A simulation. Try it.');

  const dayRef = useRef(day);
  dayRef.current = day;
  const svcRef = useRef(svc);
  svcRef.current = svc;
  const raceViewRef = useRef(raceView);
  raceViewRef.current = raceView;

  const heartRef = useRef<HeartState>({
    disk: 31,
    queue: calm ? 3 : 0,
    alive: true,
    life: 1,
    now: 31,
    wait: calm ? 3 : 0,
    beat: -1,
    last: 0,
  });
  const raceRef = useRef<RaceState>({ view: 0, start: 0, shown: -1 });
  const grinRef = useRef<GrinController | null>(null);

  useEffect(() => {
    const ctrl = startGrin({
      calm,
      heart: heartRef.current,
      race: raceRef.current,
      getDay: () => dayRef.current,
      getSvc: () => svcRef.current,
      getRaceValues: () => RACE_DATA[raceViewRef.current],
      onHeartChange: (q, d) => {
        setHeartQueue(q);
        setHeartDisk(d);
      },
      onRaceProgress: (k) => {
        const vals = RACE_DATA[raceViewRef.current];
        const big = Math.max(...vals);
        const here = vals.filter((x) => x / big <= k).length;
        if (here !== raceRef.current.shown) {
          raceRef.current.shown = here;
          setRaceProgress(k);
        }
      },
      onWasmFallback: () => setWasmFailed(true),
      onRateReady: setRateText,
      onPressedChange: setPressedText,
      onRungChange: setRungOn,
    });
    grinRef.current = ctrl;
    return () => {
      ctrl.destroy();
      grinRef.current = null;
    };
  }, [calm]);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(CMDS[cmdIdx][1]);
      setCopyLabel('copied');
    } catch {
      setCopyLabel('select it');
    }
  };

  const onKill = () => {
    const H = heartRef.current;
    const n = H.queue;
    if (H.alive) {
      H.alive = false;
      H.queue = 0;
      setHeartAlive(false);
      setHeartQueue(0);
      setKillMsg(`${n} lost, ${H.disk} safe.`);
    } else {
      H.alive = true;
      H.beat = -1;
      if (calm) H.queue = 3;
      setHeartAlive(true);
      setHeartQueue(H.queue);
      setKillMsg('Running again.');
    }
    if (calm) grinRef.current?.redraw();
  };

  const onPickRace = (i: number) => {
    setRaceView(i);
    raceViewRef.current = i;
    raceRef.current.view = i;
    raceRef.current.start = 0;
    raceRef.current.shown = -1;
    setRaceProgress(calm ? 1 : 0);
    if (calm) setTimeout(() => grinRef.current?.redraw(), 0);
  };

  const termContent = useMemo(() => {
    const s = svc < 0 ? '' : WHO[svc];
    const mine = (x: string) => !s || x === s;
    const arg = s ? ` --service ${s}` : '';
    if (kind === 2) {
      const r = SAMPLE_SPANS.filter((x) => mine(x[3]) && x[2] >= 200);
      return {
        cmd: `devour spans --slower-than-ms 200${arg}`,
        footer: `${r.length} spans; newest data received 14:05:12Z`,
        rows: r.map((x, idx) => (
          <div key={idx}>
            <span className="t">{DATE_PREFIX}{x[0]}Z</span>{' '}
            <span className={x[1] === 'ERROR' ? 'e' : undefined}>{x[1]}</span>{' '}
            {x[2].toFixed(3)}ms {x[3]}: {x[4]} <span className="t">trace=…</span>
          </div>
        )),
      };
    }
    const r = SAMPLE_LOGS.filter((x) => mine(x[2]) && (kind !== 1 || x[1] > 16));
    const cmd = `devour logs${kind === 1 ? ' --severity error' : ''}${arg}${kind === 3 ? ' --json' : ''}`;
    if (kind === 3) {
      const json = JSON.stringify({
        logs: r.slice(-2).map((x) => ({
          time_ns: Date.parse(DATE_PREFIX + x[0] + 'Z') + '000000',
          severity: x[1],
          service: x[2],
          body: x[3],
        })),
        more: r.length > 2,
      });
      return { cmd, footer: 'shortened', rows: <div>{json}</div> };
    }
    return {
      cmd,
      footer: `${r.length} logs; newest data received 14:05:12Z`,
      rows: r.map((x, idx) => (
        <div key={idx}>
          <span className="t">{DATE_PREFIX}{x[0]}Z</span>{' '}
          <span className={x[1] > 16 ? 'e' : undefined}>{levelOf(x[1])}</span>{' '}
          {x[2]}: {x[3]}
          {x[4] ? <> <span className="t">{x[4]}</span></> : null}
        </div>
      )),
    };
  }, [svc, kind]);

  const raceVals = RACE_DATA[raceView];
  const raceBig = Math.max(...raceVals);
  const raceLow = Math.min(...raceVals);

  return (
    <div className="page-home">
      <header className="wrap" id="top">
        <div className="wide">
          {wasmFailed ? (
            <img className="fallback-mark" src="./logo.svg" alt="Devour logo: a grin with fangs" />
          ) : (
            <>
              <canvas
                id="jaw"
                tabIndex={0}
                role="button"
                aria-label="A 3D grin with an eye inside. It eats trace bars. Press to bite."
                onClick={() => grinRef.current?.chew()}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    grinRef.current?.chew();
                  }
                }}
              />
              <button
                id="still"
                onClick={() => setPaused(Boolean(grinRef.current?.togglePause()))}
              >
                {paused ? 'play' : 'pause'}
              </button>
            </>
          )}
        </div>
        <h1>Devour</h1>
        <p>Logs, traces, metrics and uptime in 16 MB of memory.</p>
        <p className="note">
          Single binary for Linux (x86-64, arm64) and macOS (Apple Silicon). Written in Blood.
        </p>
        <nav aria-label="On this page">
          <a href="#/#cost">numbers</a>
          <a href="#/#features">features</a>
          <a href="#/#compare">comparison</a>
          <a href="#/docs">docs</a>
          <a href="#/#start">install</a>
          <a href="https://github.com/fahmiirsyadk/devour" target="_blank" rel="noreferrer">GitHub</a>
        </nav>
        <div className="install" id="start">
          <div className="tabs" id="ct">
            {CMDS.map(([name], i) => (
              <button
                key={name}
                aria-pressed={i === cmdIdx}
                onClick={() => {
                  setCmdIdx(i);
                  setCopyLabel('copy');
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="cmd">
            <code id="cmd">{CMDS[cmdIdx][1]}</code>
            <button id="copy" onClick={onCopy}>{copyLabel}</button>
          </div>
          <p className="say" id="cn">{CMDS[cmdIdx][2]}</p>
        </div>
      </header>

      <main className="wrap">
        <section id="cost">
          <h2>What it costs to run</h2>
          <p className="lead">Little enough to live beside your application.</p>
          <div className="gains">
            <div>
              <b>603k</b>
              <h3>spans a second</h3>
              <p>On a laptop, a million spans in a row, average of seven runs. The last one can be found at once.</p>
            </div>
            <div>
              <b>16 MB</b>
              <h3>of memory</h3>
              <p>At a thousand spans a second, as top shows it. 22 MB at full speed.</p>
            </div>
            <div>
              <b>2%</b>
              <h3>of one core</h3>
              <p>At a thousand spans a second. When nothing comes in, too little to measure.</p>
            </div>
            <div>
              <b>6.7 MB</b>
              <h3>on disk</h3>
              <p>The whole program, in one file. A million spans add 49 MB.</p>
            </div>
          </div>
          <p className="say">
            Your OpenTelemetry, Prometheus and Loki senders stay as they are.{' '}
            <a href="#/docs#send">Give them a new address.</a>
          </p>
        </section>

        {!wasmFailed && (
          <section id="live">
            <h2>Watch it live</h2>
            <p className="lead" id="rate">{rateText}</p>
            <div className="wide">
              <canvas id="glass" aria-hidden="true" />
              <canvas
                id="tube"
                role="img"
                aria-label="A demo of devour tui: logs arrive, a payment fails, its trace is opened, then a metric and the uptime checks show that the bank is down. After that the tools for agents find the same."
              />
            </div>
            <p className="say" id="pressed" aria-hidden="true">{pressedText}</p>
          </section>
        )}

        <section id="features">
          <h2>What it does for you</h2>
          <p className="lead">From the first error to the reason behind it.</p>
          <div className="bento">
            <article id="services" className="w7">
              <h3>See which service is in trouble</h3>
              <p>
                Requests, failures and response times of every service, in each environment, and
                since which version it got worse. A bloodshot eye has errors. Pick one.
              </p>
              <div className="art">
                {!wasmFailed && <canvas id="eyes" aria-hidden="true" />}
                <div className="pick" id="ep">
                  {['all', ...WHO].map((name, i) => (
                    <button
                      key={name}
                      aria-pressed={svc === i - 1}
                      onClick={() => {
                        setSvc(i - 1);
                        if (calm) setTimeout(() => grinRef.current?.redraw(), 0);
                      }}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <div className="tabs" id="rt">
                  {['logs', 'errors', 'slow spans', 'json'].map((name, i) => (
                    <button key={name} aria-pressed={kind === i} onClick={() => setKind(i)}>
                      {name}
                    </button>
                  ))}
                </div>
                <pre id="term">
                  <span className="p">$</span> {termContent.cmd}
                  {'\n\n'}
                  {termContent.rows}
                  <span className="p">{termContent.footer}</span>
                </pre>
              </div>
            </article>

            <article id="uptime" className="w5">
              <h3>Know when something goes down</h3>
              <p>
                Checks your sites, ports, DNS, certificates and cron jobs. You hear about it once
                when it breaks, and once when it is back.
              </p>
              <div className="art">
                <div className="rows">
                  <ul id="ups">
                    {UPS.map(([name, bad]) => (
                      <li key={name} className={bad ? 'bad' : undefined}>
                        <span>{name}</span>
                        <span>{bad ? `${(Math.floor(((HALF - bad) / HALF) * 1e4) / 100).toFixed(2)}%` : '100.00%'}</span>
                      </li>
                    ))}
                  </ul>
                  {!wasmFailed && <canvas id="beats" aria-hidden="true" />}
                </div>
                <div className="cmd">
                  <code>DOWN: bank (timeout) since 2026-12-23T10:05:12.007Z</code>
                </div>
                <p className="say">The last 24 hours. Sent to Slack, Discord or any webhook.</p>
              </div>
            </article>

            <article id="crash" className="w5">
              <h3>Survives a crash</h3>
              <p>
                White is on disk and stays there. Red is still waiting, and only that can be lost.
              </p>
              <div className="art">
                {!wasmFailed && <canvas id="heart" aria-hidden="true" />}
                <div className="pipe">
                  <span id="qh">in the queue: {heartQueue}</span>
                  <span id="dh">on disk: {heartDisk}</span>
                </div>
                <div className="crash">
                  <button id="kill" onClick={onKill}>{heartAlive ? 'kill -9' : 'start again'}</button>
                  <output id="ko">{killMsg}</output>
                </div>
              </div>
            </article>

            <article id="files" className="w7">
              <h3>Your data in plain files</h3>
              <p>
                One SQLite file for each day, on your own disk. Copy it or back it up. Old days can
                be deleted for you. Pick a tooth.
              </p>
              <div className="art">
                {!wasmFailed && <canvas id="days" aria-hidden="true" />}
                <div className="pick" id="dp">
                  {WEEK.map(([d], i) => (
                    <button
                      key={d}
                      aria-pressed={day === i}
                      onClick={() => {
                        setDay(i);
                        if (calm) setTimeout(() => grinRef.current?.redraw(), 0);
                      }}
                    >
                      Dec {d}
                    </button>
                  ))}
                </div>
                <div className="cmd">
                  <code id="dc">devour logs --day 2026-12-{WEEK[day][0]}</code>
                </div>
              </div>
            </article>

            <article id="traces">
              <h3>Follow one request</h3>
              <p>Every step it took, in every service, and the step that failed.</p>
              <div className="art">
                <div className="rows">
                  <ul id="steps">
                    {STEPS.map(([name, , ms, bad]) => (
                      <li key={name} className={bad ? 'bad' : undefined}>
                        <span>{name}</span>
                        <span>{ms} ms</span>
                      </li>
                    ))}
                  </ul>
                  {!wasmFailed && <canvas id="fall" aria-hidden="true" />}
                </div>
              </div>
            </article>

            <article id="alerts">
              <h3>Alerts that make sense</h3>
              <p>
                On slow or failing requests, logs, metrics, or an error nobody has seen before. Sent
                to Slack, Telegram, email and more, and quiet while you fix it.
              </p>
              <div className="art">
                {!wasmFailed && <canvas id="bell" aria-hidden="true" />}
                <div className="cmd">
                  <code id="rung" className={rungOn ? 'on' : undefined}>
                    ALERT: slow shop (p95 655.4 ms above 500 ms (shop, last 5m 0s))
                  </code>
                </div>
              </div>
            </article>

            <article id="errors">
              <h3>One error, not a thousand</h3>
              <p>
                The same error becomes one group, even with other numbers in it. Mark it as fixed,
                and see if it comes back.
              </p>
              <div className="art">
                {!wasmFailed && <canvas id="skull" aria-hidden="true" />}
                <div className="cmd">
                  <code>new&nbsp; 217&nbsp; pay&nbsp; BankTimeout: no answer after 500 ms</code>
                </div>
              </div>
            </article>

            <article id="agents" className="w7">
              <h3>Let your agent look for itself</h3>
              <p>
                Claude Code and other MCP clients get thirteen read-only tools to search logs,
                patterns, traces, errors and incidents, over stdio or Streamable HTTP.
              </p>
              <div className="art">
                {!wasmFailed && <canvas id="keyhole" aria-hidden="true" />}
                <pre>
                  <span className="p">you</span>  Why do payments fail?{'\n\n'}
                  <span className="p">list_error_groups</span>  pay: BankTimeout, 217 times{'\n'}
                  <span className="p">get_trace</span>  pay: <span className="e">charge card</span>, error, 551.87 ms{'\n'}
                  <span className="p">uptime_status</span>  bank: <span className="e">down</span>, timeout
                </pre>
                <p className="say">The real tools, with shortened answers.</p>
              </div>
            </article>

            <article id="secrets" className="w5">
              <h3>Covers passwords for you</h3>
              <p>
                Passwords, tokens and card numbers that it recognizes are covered before anything is
                stored.
              </p>
              <div className="art">
                {!wasmFailed && <canvas id="sewn" aria-hidden="true" />}
                <pre>
                  <span className="p">sent</span>{'\n'}
                  login failed password=hunter2{'\n\n'}
                  <span className="p">stored</span>{'\n'}
                  login failed password=<span className="e">*******</span>
                </pre>
              </div>
            </article>

            <article id="status-page" className="w12">
              <h3>
                A public status API for your customers
              </h3>
              <p>
                <code>GET /api/status</code> serves a minimal uptime summary (24h and 30d history,
                active incidents, no internal URLs or logs) ready for any custom status page.
              </p>
              <div className="art">
                {!wasmFailed && <canvas id="month" aria-hidden="true" />}
              </div>
            </article>
          </div>
        </section>

        <section id="compare">
          <h2>Fast, and small</h2>
          <div className="tabs" id="vt">
            {VIEWS.map((name, i) => (
              <button key={name} aria-pressed={raceView === i} onClick={() => onPickRace(i)}>
                {name}
              </button>
            ))}
          </div>
          <p className="lead" id="vn">{WORDS[raceView]} Shortest wins.</p>
          <div className="wide">
            <div className="race">
              <ul id="lanes">
                {RACE_WHO.map((who, i) => {
                  const val = raceVals[i];
                  const got = wasmFailed || val / raceBig <= raceProgress;
                  return (
                    <li key={who} className={got && val === raceLow ? 'won' : undefined}>
                      <span>{who}</span>
                      <span>{got ? `${val.toLocaleString('en')}${UNITS[raceView]}` : ''}</span>
                    </li>
                  );
                })}
              </ul>
              {!wasmFailed && <canvas id="race" aria-hidden="true" />}
            </div>
          </div>
          <p className="say how">
            Intel Core i3-1315U (8 threads), 40 GB of memory, WD SN740 NVMe disk, Ubuntu 26.10.
            Averages of two runs, seven for Devour, with default settings, December 2026. Tempo ran
            without its ingestion limit, Jaeger with Badger storage. Finding a trace is measured
            against a running server for all five (<code>devour web</code> for Devour; CLI cold
            start is ~10.6 ms). <a href="#/compare">More about each</a>
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
