import { Footer } from '../components/Footer';
import { TopNav } from '../components/TopNav';

export function Compare() {
  return (
    <div className="page-compare">
      <TopNav />
      <main>
        <h1>Devour compared</h1>
        <p className="lead">
          What each one does well, what we measured, and when the other one is the better choice.
        </p>
        <nav className="jump" aria-label="Comparisons">
          <a href="#/compare#grafana">Grafana</a>
          <a href="#/compare#jaeger">Jaeger</a>
          <a href="#/compare#victoria">VictoriaTraces</a>
          <a href="#/compare#openobserve">OpenObserve</a>
        </nav>

        <section id="grafana">
          <h2>Devour vs the Grafana stack</h2>
          <p>
            Grafana shows data that other programs keep: Loki for logs, Tempo for traces, Prometheus
            for metrics. Devour keeps and shows all three by itself.
          </p>
          <div className="scroll">
            <table>
              <thead>
                <tr><th></th><th>Devour</th><th>Grafana stack</th></tr>
              </thead>
              <tbody>
                <tr><th>Programs to run</th><td>1</td><td>4: Grafana, Loki, Tempo, Prometheus</td></tr>
                <tr><th>Alerts</th><td>built in</td><td>built in</td></tr>
                <tr><th>Uptime checks</th><td>built in: sites, ports, DNS, certificates, cron jobs</td><td>with one more program, such as blackbox_exporter</td></tr>
                <tr><th>Your own dashboards</th><td>not yet</td><td>yes, its strongest side</td></tr>
                <tr><th>Searching</th><td>filters, in the terminal, as JSON and over MCP</td><td>PromQL, LogQL and TraceQL</td></tr>
                <tr><th>Users and roles</th><td>no</td><td>yes</td></tr>
                <tr><th>More than one server</th><td>no</td><td>yes</td></tr>
                <tr><th>Traces taken in</th><td className="won">603,000 spans a second</td><td>164,000 spans a second (Tempo)</td></tr>
                <tr><th>Finding one trace</th><td className="won">2.4 ms</td><td>230 ms (Tempo)</td></tr>
                <tr><th>Most memory</th><td className="won">10 MiB</td><td>1,956 MiB (Tempo alone)</td></tr>
                <tr><th>Disk for each span</th><td className="won">49 bytes</td><td>139 to 223 bytes (Tempo)</td></tr>
              </tbody>
            </table>
          </div>
          <div className="pick2">
            <div>
              <h3>Choose Devour if</h3>
              <ul>
                <li>you have one server and a few services</li>
                <li>you want logs, traces, metrics and uptime without running a stack for it</li>
                <li>you live in the terminal, or let an agent search</li>
              </ul>
            </div>
            <div>
              <h3>Choose Grafana if</h3>
              <ul>
                <li>your team depends on its dashboards or on PromQL</li>
                <li>you need logins and roles</li>
                <li>one server is not enough, or you need multi-node HA clustering</li>
              </ul>
            </div>
          </div>
          <div className="move">
            <h3>Moving over</h3>
            <p>What sends data can stay. Give it the address of Devour:</p>
            <pre>
              <span className="p"># OpenTelemetry SDK</span>{'\n'}
              OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318{'\n\n'}
              <span className="p"># Prometheus</span>{'\n'}
              remote_write: [{'{'} url: http://127.0.0.1:4318/api/v1/write {'}'}]{'\n\n'}
              <span className="p"># Alloy, Promtail and others that push to Loki</span>{'\n'}
              url: http://127.0.0.1:4318/loki/api/v1/push
            </pre>
            <p className="move-note">Grafana dashboards, alert rules and old data do not move with you.</p>
          </div>
        </section>

        <section id="jaeger">
          <h2>Devour vs Jaeger</h2>
          <p>Jaeger is made for traces, and only for traces. For logs and metrics it needs others beside it.</p>
          <div className="scroll">
            <table>
              <thead>
                <tr><th></th><th>Devour</th><th>Jaeger 2.23, with Badger</th></tr>
              </thead>
              <tbody>
                <tr><th>Keeps</th><td>logs, traces, metrics, uptime</td><td>traces</td></tr>
                <tr><th>Alerts</th><td>built in</td><td>no</td></tr>
                <tr><th>Map of services</th><td>no</td><td>yes</td></tr>
                <tr><th>Traces taken in</th><td className="won">603,000 spans a second</td><td>9,600 spans a second</td></tr>
                <tr><th>Finding one trace</th><td className="won">2.4 ms</td><td>3.2 ms</td></tr>
                <tr><th>Most memory</th><td className="won">10 MiB</td><td>1,323 MiB</td></tr>
                <tr><th>Disk for each span</th><td className="won">49 bytes</td><td>360 bytes</td></tr>
              </tbody>
            </table>
          </div>
          <div className="pick2">
            <div>
              <h3>Choose Devour if</h3>
              <ul>
                <li>you want the logs next to the trace</li>
                <li>memory and disk are small</li>
              </ul>
            </div>
            <div>
              <h3>Choose Jaeger if</h3>
              <ul>
                <li>you only need traces and want its web page and service map</li>
                <li>you want to keep them in Cassandra, Elasticsearch or another database</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="victoria">
          <h2>Devour vs VictoriaTraces</h2>
          <p>
            VictoriaTraces is a fast store for traces. Its sisters VictoriaLogs and VictoriaMetrics
            keep the rest, each as a program of its own.
          </p>
          <div className="scroll">
            <table>
              <thead>
                <tr><th></th><th>Devour</th><th>VictoriaTraces 0.13</th></tr>
              </thead>
              <tbody>
                <tr><th>Keeps</th><td>logs, traces, metrics, uptime</td><td>traces</td></tr>
                <tr><th>Traces taken in</th><td className="won">603,000 spans a second</td><td>135,000 spans a second</td></tr>
                <tr><th>Until the last span can be found</th><td className="won">less than 0.1 s</td><td>20 s</td></tr>
                <tr><th>Finding one trace</th><td className="won">2.4 ms</td><td>11 ms</td></tr>
                <tr><th>Most memory</th><td className="won">10 MiB</td><td>534 MiB</td></tr>
                <tr><th>Disk for each span</th><td className="won">49 bytes</td><td>61 bytes</td></tr>
              </tbody>
            </table>
          </div>
          <div className="pick2">
            <div>
              <h3>Choose Devour if</h3>
              <ul>
                <li>you want everything in one program</li>
                <li>new data must be there at once</li>
              </ul>
            </div>
            <div>
              <h3>Choose VictoriaTraces if</h3>
              <ul>
                <li>you already run VictoriaMetrics and Grafana</li>
                <li>you need to grow to several servers</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="openobserve">
          <h2>Devour vs OpenObserve</h2>
          <p>
            OpenObserve is the closest one: logs, metrics and traces in one program. It has far more
            in its web page, and needs far more to run.
          </p>
          <div className="scroll">
            <table>
              <thead>
                <tr><th></th><th>Devour</th><th>OpenObserve 1.3</th></tr>
              </thead>
              <tbody>
                <tr><th>Keeps</th><td>logs, traces, metrics, uptime</td><td>logs, traces, metrics</td></tr>
                <tr><th>Dashboards and SQL</th><td>no</td><td>yes</td></tr>
                <tr><th>Traces taken in</th><td className="won">603,000 spans a second</td><td>105,000 spans a second</td></tr>
                <tr><th>Finding one trace</th><td className="won">2.4 ms</td><td>371 ms</td></tr>
                <tr><th>Most memory</th><td className="won">10 MiB</td><td>1,224 MiB</td></tr>
                <tr><th>Size of the program</th><td className="won">6.7 MB</td><td>523 MB</td></tr>
              </tbody>
            </table>
          </div>
          <div className="pick2">
            <div>
              <h3>Choose Devour if</h3>
              <ul>
                <li>it has to fit beside your application on a small server</li>
                <li>you want uptime checks in the same place</li>
              </ul>
            </div>
            <div>
              <h3>Choose OpenObserve if</h3>
              <ul>
                <li>you want dashboards, SQL and a full web page</li>
                <li>you keep data in object storage</li>
              </ul>
            </div>
          </div>
        </section>

        <div className="how">
          <h2>Methodology</h2>
          <p>The better result of each row is bold.</p>
          <dl>
            <dt>Hardware</dt><dd>Intel Core i3-1315U (8 threads), 40 GB of memory, WD SN740 NVMe SSD, Ubuntu 26.10.</dd>
            <dt>Versions</dt><dd>Tempo 3.1.2, Jaeger 2.23.0 with Badger, VictoriaTraces 0.13.0, OpenObserve 1.3.0. Measured on 25 December 2026.</dd>
            <dt>Workload</dt><dd>One million unique spans from eight concurrent clients. Results are averages of two runs, seven for Devour. All ran on mains power.</dd>
            <dt>Configuration</dt><dd>One program at a time, with its default settings. The ingestion limit of Tempo (15 MB a second) was lifted.</dd>
            <dt>Memory</dt><dd>Peak memory of the process, without the program file and the file cache.</dd>
            <dt>Finding a trace</dt><dd>Measured against a running server for all five (<code>devour web</code> with its bounded trace filter cache for Devour; CLI cold start is ~10.6 ms).</dd>
            <dt>Small load</dt><dd>The figures for 1,000 spans a second on the first page: five services with 200 spans a second each, for 20 seconds. Devour used 2% of one core and 16 MB of resident memory.</dd>
          </dl>
        </div>
      </main>
      <Footer />
    </div>
  );
}
