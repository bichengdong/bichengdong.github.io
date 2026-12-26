(() => {
  const root = document.querySelector('.visitors');
  const find = selector => root.querySelector(selector);
  const en = root.lang === 'en';
  const format = new Intl.NumberFormat(root.lang);
  const summary = find('.visitors-summary');
  const select = find('select');
  const chart = find('.visitors-chart');
  const label = find('output');
  const svg = find('svg');
  const focus = find('.visitors-focus');

  async function read(name) {
    const url = root.dataset.source + name + '.json?v=' + root.dataset.version;
    const response = await fetch(url, { mode: 'same-origin', credentials: 'omit' });
    if (!response.ok) throw new Error(name);
    return response.json();
  }

  function render([regions, { visits, start, end }]) {
    const name = code => regions[code][en ? 1 : 0];
    const sorted = Object.keys(visits).sort((a, b) => visits[b] - visits[a]);
    const total = sorted.reduce((n, code) => n + visits[code], 0);
    const period = start && end ? start + ' – ' + end + ' · ' : '';
    if (total) {
      summary.textContent = period + (en
        ? `${format.format(total)} visits · ${sorted.length} countries and regions`
        : `${format.format(total)} 次访问 · ${sorted.length} 个国家和地区`);
    } else if (!find('.visitors-consent')) {
      summary.textContent = en ? 'Visitor tracking is off. Select a country or region to explore the map.'
                               : '尚未开启访客统计。可在地图上点选国家或地区。';
    }

    const paths = {};
    const make = tag => document.createElementNS(svg.namespaceURI, tag);
    const land = find('.visitors-land');
    for (const code of Object.keys(regions).sort((a, b) => name(a).localeCompare(name(b), root.lang))) {
      select.add(new Option(name(code), code));
      const outline = regions[code][4];
      if (!outline) continue;
      const path = make('path');
      path.setAttribute('d', outline);
      path.dataset.code = code;
      land.append(path);
      paths[code] = path;
    }

    const bubbles = find('.visitors-bubbles');
    const list = find('ol');
    for (const code of sorted) {
      const [, , x, y] = regions[code];
      const bubble = make('circle');
      bubble.setAttribute('cx', x);
      bubble.setAttribute('cy', y);
      bubble.setAttribute('r', 5 + 17 * Math.sqrt(visits[code] / visits[sorted[0]]));
      bubble.dataset.code = code;
      bubbles.prepend(bubble);
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      const count = document.createElement('span');
      count.textContent = format.format(visits[code]);
      button.append(name(code), count);
      button.onclick = () => {
        choose(code);
        chart.scrollIntoView({ block: 'nearest' });
      };
      item.append(button);
      list.append(item);
    }
    find('details').hidden = !total;
    chart.hidden = false;
    select.disabled = false;

    let active = '';
    function show(code) {
      paths[active]?.classList.remove('selected');
      active = code;
      label.hidden = !code;
      if (!code) {
        focus.setAttribute('cx', -30);
        return;
      }
      paths[code]?.classList.add('selected');
      const [, , x, y] = regions[code];
      const value = visits[code];
      const count = value ? format.format(value) + (en ? (value === 1 ? ' visit' : ' visits') : ' 次访问')
                          : (en ? 'No data' : '暂无数据');
      label.textContent = name(code) + ' · ' + count;
      focus.setAttribute('cx', x);
      focus.setAttribute('cy', y);
      const { width, height } = chart.getBoundingClientRect();
      const left = Math.min(width - label.offsetWidth, x * width / 1000 - label.offsetWidth / 2);
      const top = y * height / 450;
      label.style.left = Math.max(left, 0) + 'px';
      label.style.top = (top < label.offsetHeight + 18 ? top + 14 : top - label.offsetHeight - 14) + 'px';
    }
    function choose(code) {
      select.value = code;
      show(code);
    }
    const hit = event => event.target.dataset.code || '';
    select.onchange = () => show(select.value);
    svg.onpointermove = event => {
      if (event.pointerType !== 'mouse') return;
      const code = hit(event);
      if (active !== (code || select.value)) show(code || select.value);
    };
    svg.onpointerleave = () => show(select.value);
    svg.onclick = event => choose(hit(event));
    window.addEventListener('resize', () => show(select.value));
  }

  Promise.all([read('regions'), read('counts')]).then(render).catch(() => {
    summary.textContent = en ? 'The visitor map could not be loaded.' : '访客地图暂时无法加载。';
  });
})();
