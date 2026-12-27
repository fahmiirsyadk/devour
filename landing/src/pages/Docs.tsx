import { useEffect, useRef, useState } from 'react';
import { Footer } from '../components/Footer';
import { TopNav } from '../components/TopNav';
import { highlightCode } from '../lib/highlight';

import installHtml from '../../docs/install.html?raw';
import firstStepsHtml from '../../docs/first-steps.html?raw';
import sendHtml from '../../docs/send.html?raw';
import configurationHtml from '../../docs/configuration.html?raw';
import searchHtml from '../../docs/search.html?raw';
import servicesHtml from '../../docs/services.html?raw';
import errorsHtml from '../../docs/errors.html?raw';
import uptimeHtml from '../../docs/uptime.html?raw';
import alertsHtml from '../../docs/alerts.html?raw';
import terminalHtml from '../../docs/terminal.html?raw';
import agentsHtml from '../../docs/agents.html?raw';
import storageHtml from '../../docs/storage.html?raw';
import limitsHtml from '../../docs/limits.html?raw';

const CHAPTERS = [
  { id: 'install', title: 'Install', html: installHtml },
  { id: 'first-steps', title: 'First steps', html: firstStepsHtml },
  { id: 'send', title: 'Send data', html: sendHtml },
  { id: 'configuration', title: 'Configuration', html: configurationHtml },
  { id: 'search', title: 'Search', html: searchHtml },
  { id: 'services', title: 'Services', html: servicesHtml },
  { id: 'errors', title: 'Errors', html: errorsHtml },
  { id: 'uptime', title: 'Uptime checks', html: uptimeHtml },
  { id: 'alerts', title: 'Alerts', html: alertsHtml },
  { id: 'terminal', title: 'Terminal', html: terminalHtml },
  { id: 'agents', title: 'Agents', html: agentsHtml },
  { id: 'storage', title: 'Storage', html: storageHtml },
  { id: 'limits', title: 'Limits', html: limitsHtml },
];

export function Docs() {
  const [active, setActive] = useState(CHAPTERS[0].id);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    // Rewrite bare #section links inside doc chapters to #/docs#section so hash routing stays on Docs.
    for (const a of main.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
      const href = a.getAttribute('href') ?? '';
      if (href.length > 1 && !href.startsWith('#/')) {
        a.setAttribute('href', `#/docs${href}`);
      }
    }

    // Wrap wide tables in a horizontal scroll container.
    for (const t of main.querySelectorAll('table')) {
      if (t.parentElement?.classList.contains('scroll')) continue;
      const d = document.createElement('div');
      d.className = 'scroll';
      t.replaceWith(d);
      d.append(t);
    }

    // Syntax-highlight every code block and add a copy button.
    for (const pre of main.querySelectorAll('pre')) {
      if (pre.parentElement?.classList.contains('code-block')) continue;
      const raw = pre.textContent ?? '';
      const { html } = highlightCode(raw, pre.dataset.lang);
      pre.innerHTML = html;

      const wrap = document.createElement('div');
      wrap.className = 'code-block';
      pre.replaceWith(wrap);
      wrap.append(pre);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'code-copy';
      btn.textContent = 'copy';
      btn.setAttribute('aria-label', 'Copy code');
      btn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(raw);
          btn.textContent = 'copied';
          btn.classList.add('done');
          window.setTimeout(() => {
            btn.textContent = 'copy';
            btn.classList.remove('done');
          }, 1600);
        } catch {
          btn.textContent = 'select';
        }
      });
      wrap.append(btn);
    }

    const parts = CHAPTERS.map((c) => document.getElementById(c.id));
    const onScroll = () => {
      let current = CHAPTERS[0].id;
      for (let i = 0; i < parts.length; i++) {
        const el = parts[i];
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.35) {
          current = CHAPTERS[i].id;
        }
      }
      setActive(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="page-docs">
      <TopNav />
      <div className="book">
        <nav aria-label="Chapters">
          <ul>
            {CHAPTERS.map((c) => (
              <li key={c.id}>
                <a
                  href={`#/docs#${c.id}`}
                  className={active === c.id ? 'here' : undefined}
                  aria-current={active === c.id ? 'true' : undefined}
                >
                  {c.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <main ref={mainRef}>
          <h1>Documentation</h1>
          <p>
            How to run Devour, send data to it, and find what is wrong. For AI agents, see{' '}
            <a href="./llms.txt">llms.txt</a>.
          </p>
          {CHAPTERS.map((c) => (
            <div key={c.id} dangerouslySetInnerHTML={{ __html: c.html }} />
          ))}
        </main>
      </div>
      <Footer />
    </div>
  );
}
