// Lightweight, zero-dependency syntax highlighter tailored to Devour docs
// (JSON, YAML, systemd INI, shell commands, and CLI output).

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

type Lang = 'json' | 'yaml' | 'ini' | 'bash' | 'output';

function detectLang(raw: string): Lang {
  const text = raw.trim();
  if (!text) return 'output';
  if (text.startsWith('{') || text.startsWith('[')) return 'json';
  if (/^\[Unit\]|^\[Service\]/m.test(text)) return 'ini';
  if (/^(receivers|remote_write|exporters|service):/m.test(text)) return 'yaml';
  if (
    /^(devour|curl|blood|export|cat|sudo|journalctl|cp|ssh|claude|if\s+|https?:\/\/)/m.test(text)
  ) {
    return 'bash';
  }
  return 'output';
}

function highlightJson(raw: string): string {
  const re =
    /("(?:\\.|[^"\\])*")\s*:|("(?:\\.|[^"\\])*")|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;
  let out = '';
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    out += esc(raw.slice(last, m.index));
    if (m[1]) {
      out += `<span class="hl-key">${esc(m[1])}</span>:`;
    } else if (m[2]) {
      out += `<span class="hl-str">${esc(m[2])}</span>`;
    } else if (m[3]) {
      out += `<span class="hl-kw">${esc(m[3])}</span>`;
    } else if (m[4]) {
      out += `<span class="hl-num">${esc(m[4])}</span>`;
    }
    last = re.lastIndex;
  }
  return out + esc(raw.slice(last));
}

function highlightYaml(raw: string): string {
  return raw
    .split('\n')
    .map((line) => {
      if (/^\s*#/.test(line)) return `<span class="hl-com">${esc(line)}</span>`;
      const m = line.match(/^(\s*(?:-\s+)?)([A-Za-z0-9_.-]+)(:)(.*)$/);
      if (!m) return esc(line);
      const [, indent, key, colon, rest] = m;
      const val = rest.replace(
        /\b(true|false|null)\b|(\b\d+(?:\.\d+)?\b)|(https?:\/\/\S+)/g,
        (tok, kw, num, url) => {
          if (kw) return `<span class="hl-kw">${esc(kw)}</span>`;
          if (num) return `<span class="hl-num">${esc(num)}</span>`;
          if (url) return `<span class="hl-str">${esc(url)}</span>`;
          return esc(tok);
        },
      );
      return `${esc(indent)}<span class="hl-key">${esc(key)}</span>${colon}${
        val === rest ? esc(rest) : val
      }`;
    })
    .join('\n');
}

function highlightIni(raw: string): string {
  return raw
    .split('\n')
    .map((line) => {
      if (/^\s*#/.test(line)) return `<span class="hl-com">${esc(line)}</span>`;
      if (/^\s*\[.+\]\s*$/.test(line)) return `<span class="hl-kw">${esc(line)}</span>`;
      const eq = line.indexOf('=');
      if (eq > 0) {
        return `<span class="hl-key">${esc(line.slice(0, eq))}</span>=<span class="hl-str">${esc(
          line.slice(eq + 1),
        )}</span>`;
      }
      return esc(line);
    })
    .join('\n');
}

function highlightBash(raw: string): string {
  return raw
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('#')) return `<span class="hl-com">${esc(line)}</span>`;
      if (trimmed.startsWith('{') || trimmed.startsWith('}') || trimmed.startsWith('"')) {
        return highlightJson(line);
      }
      const re =
        /(#[^\n]*$)|("(?:\\.|[^"\\])*"|'[^']*')|(https?:\/\/[^\s"'\\]+)|(\s--?[A-Za-z0-9_-]+)|(\b(?:devour|curl|blood|export|cat|sudo|systemctl|journalctl|cp|ssh|claude|sh|if|then|else|fi)\b)|([A-Z][A-Z0-9_]+=)/g;
      let out = '';
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line)) !== null) {
        out += esc(line.slice(last, m.index));
        if (m[1]) out += `<span class="hl-com">${esc(m[1])}</span>`;
        else if (m[2]) out += `<span class="hl-str">${esc(m[2])}</span>`;
        else if (m[3]) out += `<span class="hl-str">${esc(m[3])}</span>`;
        else if (m[4]) out += `<span class="hl-flag">${esc(m[4])}</span>`;
        else if (m[5]) out += `<span class="hl-cmd">${esc(m[5])}</span>`;
        else if (m[6]) out += `<span class="hl-key">${esc(m[6])}</span>`;
        last = re.lastIndex;
      }
      return out + esc(line.slice(last));
    })
    .join('\n');
}

function highlightOutput(raw: string): string {
  return raw
    .split('\n')
    .map((line) => {
      if (/^[A-Z0-9 _]+$/.test(line.trim()) && line.trim().length > 3) {
        return `<span class="hl-key">${esc(line)}</span>`;
      }
      const re =
        /(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)|\b(ERROR|FATAL|ALERT|DOWN|firing|down)\b|\b(WARN|failing)\b|\b(INFO|up)\b|(https?:\/\/[^\s]+)/g;
      let out = '';
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line)) !== null) {
        out += esc(line.slice(last, m.index));
        if (m[1]) out += `<span class="hl-com">${esc(m[1])}</span>`;
        else if (m[2]) out += `<span class="hl-err">${esc(m[2])}</span>`;
        else if (m[3]) out += `<span class="hl-flag">${esc(m[3])}</span>`;
        else if (m[4]) out += `<span class="hl-ok">${esc(m[4])}</span>`;
        else if (m[5]) out += `<span class="hl-str">${esc(m[5])}</span>`;
        last = re.lastIndex;
      }
      return out + esc(line.slice(last));
    })
    .join('\n');
}

export function highlightCode(raw: string, explicitLang?: string): { html: string; lang: Lang } {
  const lang = (explicitLang as Lang) || detectLang(raw);
  switch (lang) {
    case 'json':
      return { html: highlightJson(raw), lang };
    case 'yaml':
      return { html: highlightYaml(raw), lang };
    case 'ini':
      return { html: highlightIni(raw), lang };
    case 'bash':
      return { html: highlightBash(raw), lang };
    default:
      return { html: highlightOutput(raw), lang };
  }
}
