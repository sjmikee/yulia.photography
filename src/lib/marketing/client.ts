import { formatValue, type Envelope, type Point, type Report, type Table } from './model.ts';
let cleanup: (() => void)[] = [];
const element = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, classes?: string) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (classes) node.className = classes;
  return node;
};
const numberFormat = new Intl.NumberFormat('he-IL', { maximumFractionDigits: 1 });
const localeDate = new Intl.DateTimeFormat('he-IL', { dateStyle: 'medium', timeStyle: 'short' });
function trendChart(report: NonNullable<Report['trend']>) {
  const section = element('section', undefined, 'marketing-panel marketing-trend');
  section.append(element('h3', report.title));
  if (!report.points.length) {
    section.append(element('p', 'אין פעילות להצגה בטווח שבחרת.', 'marketing-muted'));
    return section;
  }
  const summary = element('p', undefined, 'marketing-chart-label');
  summary.setAttribute('aria-live', 'polite');
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  const width = 720,
    height = 178,
    margin = 16;
  svg.setAttribute('viewBox', '0 0 720 178');
  svg.setAttribute('aria-hidden', 'true');
  const points = report.points,
    peak = Math.max(1, ...points.map((p) => p.value));
  const plot = points.map((p, i) => [
    margin + ((width - 2 * margin) * i) / Math.max(1, points.length - 1),
    height - margin - ((height - 2 * margin) * p.value) / peak,
  ]);
  const baseline = height - margin;
  for (const y of [baseline, baseline - (height - 2 * margin) / 2, margin]) {
    const line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', String(margin));
    line.setAttribute('x2', String(width - margin));
    line.setAttribute('y1', String(y));
    line.setAttribute('y2', String(y));
    line.setAttribute('class', 'marketing-gridline');
    svg.append(line);
  }
  const area = document.createElementNS(svgNS, 'polygon'),
    curve = document.createElementNS(svgNS, 'polyline');
  const coords = plot.map((p) => p.join(',')).join(' ');
  area.setAttribute('points', plot[0][0] + ',' + baseline + ' ' + coords + ' ' + plot.at(-1)?.[0] + ',' + baseline);
  area.setAttribute('class', 'marketing-chart-fill');
  curve.setAttribute('points', coords);
  curve.setAttribute('class', 'marketing-chart-line');
  const marker = document.createElementNS(svgNS, 'circle');
  marker.setAttribute('r', '5');
  marker.setAttribute('class', 'marketing-chart-marker');
  svg.append(area, curve, marker);
  const select = element('input');
  select.type = 'range';
  select.min = '0';
  select.max = String(points.length - 1);
  select.value = String(points.length - 1);
  select.dir = 'ltr';
  select.setAttribute('aria-label', 'בחירת נקודת זמן');
  const show = (i: number) => {
    if (!points[i]) return;
    const point: Point = points[i];
    const value = point.label + ': ' + numberFormat.format(point.value);
    summary.textContent = value;
    select.value = String(i);
    select.setAttribute('aria-valuetext', value);
    marker.setAttribute('cx', String(plot[i][0]));
    marker.setAttribute('cy', String(plot[i][1]));
  };
  select.addEventListener('input', () => show(Number(select.value)));
  svg.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const bounds = svg.getBoundingClientRect();
    const ratio = (((e.clientX - bounds.left) / bounds.width) * width - margin) / (width - 2 * margin);
    show(Math.max(0, Math.min(points.length - 1, Math.round(ratio * (points.length - 1)))));
  });
  show(points.length - 1);
  const ticks = element('div', undefined, 'marketing-chart-ticks');
  ticks.dir = 'ltr';
  ticks.append(element('span', points[0].label), element('span', points.at(-1)?.label));
  section.append(summary, svg, ticks, select);
  return section;
}
function tableView(table: Table) {
  const section = element('section', undefined, 'marketing-panel');
  section.append(element('h3', table.title));
  if (table.note) section.append(element('p', table.note, 'marketing-muted'));
  if (!table.rows.length) {
    section.append(element('p', 'אין נתונים בטווח הזה.', 'marketing-muted'));
    return section;
  }
  const filter = element('input');
  filter.type = 'search';
  filter.placeholder = 'סינון שורות';
  filter.className = 'marketing-search';
  filter.setAttribute('aria-label', 'סינון: ' + table.title);
  const viewport = element('div', undefined, 'marketing-table-overflow');
  viewport.tabIndex = 0;
  viewport.setAttribute('aria-label', table.title);
  const grid = element('table');
  const head = element('thead'),
    headings = element('tr'),
    body = element('tbody');
  let sort = -1,
    desc = false;
  const refresh = () => {
    const query = filter.value.trim().toLowerCase();
    const rows = table.rows
      .filter((r) =>
        r.some((v) =>
          String(v ?? '')
            .toLowerCase()
            .includes(query)
        )
      )
      .slice();
    if (sort >= 0)
      rows.sort((a, b) => {
        const x = a[sort],
          y = b[sort];
        if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
        const compare =
          typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'he');
        return desc ? -compare : compare;
      });
    Array.from(headings.children).forEach((cell, i) => {
      if (i === sort) cell.setAttribute('aria-sort', desc ? 'descending' : 'ascending');
      else cell.removeAttribute('aria-sort');
    });
    body.replaceChildren(
      ...rows.map((row) => {
        const tr = element('tr');
        row.forEach((v, i) => {
          const cell = element('td'),
            value = element('bdi', formatValue(v, table.columns[i]?.format));
          cell.append(value);
          tr.append(cell);
        });
        return tr;
      })
    );
    if (!rows.length) {
      const r = element('tr'),
        c = element('td', 'לא נמצאו שורות שמתאימות לסינון.');
      c.colSpan = table.columns.length;
      r.append(c);
      body.append(r);
    }
  };
  for (const [i, col] of table.columns.entries()) {
    const th = element('th');
    th.scope = 'col';
    const button = element('button', col.label + ' ↕');
    button.type = 'button';
    button.addEventListener('click', () => {
      desc = sort === i ? !desc : i > 0;
      sort = i;
      refresh();
    });
    th.append(button);
    headings.append(th);
  }
  filter.addEventListener('input', refresh);
  refresh();
  head.append(headings);
  grid.append(head, body);
  viewport.append(grid);
  section.append(filter, viewport);
  return section;
}
function draw(root: HTMLElement, report: Report) {
  const group = element('div', undefined, 'marketing-cards');
  for (const metric of report.cards) {
    const card = element('section', undefined, 'marketing-kpi'),
      label = element('h3', metric.label),
      value = element('p', formatValue(metric.value, metric.format), 'marketing-metric');
    card.append(label, value);
    if (typeof metric.previous === 'number') {
      const gain = metric.value !== null && metric.previous > 0 ? metric.value / metric.previous - 1 : null;
      card.append(
        element(
          'p',
          'קודם: ' +
            formatValue(metric.previous, metric.format) +
            (gain !== null && metric.format !== 'percent'
              ? ' · ' + (gain > 0 ? '+' : '') + formatValue(gain, 'percent')
              : ''),
          'marketing-muted'
        )
      );
    }
    if (metric.detail) card.append(element('p', metric.detail, 'marketing-muted'));
    group.append(card);
  }
  const nodes: HTMLElement[] = [group];
  if (report.trend) nodes.push(trendChart(report.trend));
  if (report.insights?.length) {
    const box = element('section', undefined, 'marketing-insights');
    box.append(element('h3', 'מה כדאי לבדוק'));
    const list = element('ul');
    for (const s of report.insights) list.append(element('li', s));
    box.append(list);
    nodes.push(box);
  }
  const tables = element('div', undefined, 'marketing-tables');
  report.tables.forEach((t) => tables.append(tableView(t)));
  nodes.push(tables);
  if (report.notes.length) {
    const notes = element('details', undefined, 'marketing-notes'),
      list = element('ul');
    notes.append(element('summary', 'איך לקרוא את הנתונים'));
    if (root.closest('[data-snapshot]:not([data-snapshot=""])')) notes.open = true;
    report.notes.forEach((m) => list.append(element('li', m)));
    notes.append(list);
    nodes.push(notes);
  }
  root.replaceChildren(...nodes);
}
function attachReport(root: HTMLElement) {
  if (root.dataset.started) return;
  root.dataset.started = '1';
  const page = root.dataset.module ?? '',
    snapshot = root.dataset.snapshot;
  const out = root.querySelector<HTMLElement>('[data-output]')!;
  const status = root.querySelector<HTMLElement>('[data-status]')!;
  const error = root.querySelector<HTMLElement>('[data-error]')!;
  const loading = root.querySelector<HTMLElement>('[data-skeleton]')!;
  const again = root.querySelector<HTMLButtonElement>('[data-reload]')!;
  let timer: number | undefined, active: AbortController | undefined;
  let succeeded = false;
  const halt = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  async function refresh() {
    if (active || !root.isConnected) return;
    halt();
    const request = new AbortController();
    active = request;
    root.setAttribute('aria-busy', 'true');
    again.disabled = true;
    const endpoint = snapshot ? '/api/marketing/snapshot' : '/api/marketing/report';
    const params = new URLSearchParams(location.search);
    if (snapshot) {
      params.delete('format');
      params.set('id', snapshot);
    } else params.set('page', page);
    try {
      const response = await fetch(endpoint + '?' + params, { cache: 'no-store', signal: request.signal });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error || 'לא ניתן לטעון את הדוח.');
      }
      if (snapshot) {
        const result = (await response.json()) as Report;
        draw(out, result);
        status.textContent = 'עותק שמור' + (result.range ? ' · ' + result.range.start + ' עד ' + result.range.end : '');
      } else {
        const result = (await response.json()) as Envelope;
        const data = result.data;
        draw(out, data);
        status.textContent = [
          result.demo
            ? 'נתוני הדגמה בלבד'
            : result.stale
              ? 'מידע ישן · עדכון אחרון: ' + localeDate.format(new Date(result.updated))
              : 'עדכון אחרון: ' + localeDate.format(new Date(result.updated)),
          data.range ? data.range.start + ' עד ' + data.range.end : '',
          data.comparison ? 'השוואה: ' + data.comparison.start + ' עד ' + data.comparison.end : '',
        ]
          .filter(Boolean)
          .join(' · ');
      }
      error.hidden = true;
      succeeded = true;
    } catch (e) {
      if (request.signal.aborted) return;
      error.textContent =
        (e instanceof Error ? e.message : 'לא ניתן לטעון את הדוח.') + (succeeded ? ' העדכון הקודם עדיין מוצג.' : '');
      error.hidden = false;
      status.textContent = succeeded ? 'הנתונים המוצגים לא מעודכנים.' : 'הטעינה נכשלה.';
    } finally {
      active = undefined;
      loading.hidden = true;
      again.disabled = false;
      root.setAttribute('aria-busy', 'false');
      if (page === 'live' && !document.hidden && root.isConnected && !request.signal.aborted)
        timer = window.setTimeout(refresh, 60000);
    }
  }
  function visibility() {
    if (document.hidden) halt();
    else if (page === 'live') void refresh();
  }
  again.addEventListener('click', refresh);
  if (page === 'live') document.addEventListener('visibilitychange', visibility);
  cleanup.push(() => {
    halt();
    active?.abort();
    document.removeEventListener('visibilitychange', visibility);
  });
  void refresh();
}
export function startMarketingReports() {
  document.querySelectorAll<HTMLElement>('[data-marketing-report]').forEach(attachReport);
}
document.addEventListener('astro:before-swap', () => {
  for (const dispose of cleanup) dispose();
  cleanup = [];
});
