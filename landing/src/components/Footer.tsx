export function Footer() {
  return (
    <footer>
      <div className="menu">
        <div className="who">
          <img id="mark" src="./logo.svg" alt="Devour logo: a grin with fangs" />
          <p>Logs, traces, metrics and uptime in 16 MB of memory.</p>
        </div>
        <div>
          <h2>Product</h2>
          <ul>
            <li><a href="#/#services">Services and logs</a></li>
            <li><a href="#/#traces">Traces</a></li>
            <li><a href="#/#errors">Error groups</a></li>
            <li><a href="#/#alerts">Alerts</a></li>
            <li><a href="#/#uptime">Uptime</a></li>
            <li><a href="#/#agents">AI agents</a></li>
            <li><a href="#/#live">Terminal</a></li>
          </ul>
        </div>
        <div>
          <h2>Docs</h2>
          <ul>
            <li><a href="#/docs#install">Install</a></li>
            <li><a href="#/docs#first-steps">First steps</a></li>
            <li><a href="#/docs#send">Send data</a></li>
            <li><a href="#/docs#configuration">Configuration</a></li>
            <li><a href="#/docs#search">Search</a></li>
            <li><a href="#/docs#alerts">Alerts</a></li>
            <li><a href="#/docs#uptime">Uptime checks</a></li>
            <li><a href="#/docs#agents">Agents over MCP</a></li>
            <li><a href="#/docs#storage">Storage</a></li>
            <li><a href="#/docs#limits">Limits</a></li>
          </ul>
        </div>
        <div>
          <h2>Compare</h2>
          <ul>
            <li><a href="#/compare#grafana">Devour vs Grafana</a></li>
            <li><a href="#/compare#jaeger">Devour vs Jaeger</a></li>
            <li><a href="#/compare#victoria">Devour vs VictoriaTraces</a></li>
            <li><a href="#/compare#openobserve">Devour vs OpenObserve</a></li>
            <li><a href="#/#compare">All numbers</a></li>
          </ul>
        </div>
        <div>
          <h2>Works with</h2>
          <ul>
            <li><a href="#/docs#send">OpenTelemetry</a></li>
            <li><a href="#/docs#send">Prometheus remote write</a></li>
            <li><a href="#/docs#send">Loki push</a></li>
            <li><a href="#/docs#send">/metrics pages</a></li>
            <li><a href="#/docs#uptime">Slack and Discord</a></li>
            <li><a href="#/docs#agents">Claude Code</a></li>
          </ul>
        </div>
        <div>
          <h2>Project</h2>
          <ul>
            <li><a href="https://github.com/fahmiirsyadk/devour" target="_blank" rel="noreferrer">GitHub</a></li>
            <li><a href="https://github.com/fahmiirsyadk/devour/releases" target="_blank" rel="noreferrer">Releases</a></li>
            <li><a href="./llms.txt">llms.txt</a></li>
            <li><a href="#/#status-page">Status API</a></li>
          </ul>
        </div>
      </div>
      <p className="fine">
        All data on these pages is sample data, except the measurements. Open source under MIT on{' '}
        <a href="https://github.com/fahmiirsyadk/devour" target="_blank" rel="noreferrer">GitHub</a>.
        Written in <a href="https://blood-lang.org">Blood</a>, not affiliated with the Blood project.
        Grafana, Tempo, Loki, Prometheus, Jaeger, VictoriaTraces and OpenObserve belong to their owners.
      </p>
    </footer>
  );
}
