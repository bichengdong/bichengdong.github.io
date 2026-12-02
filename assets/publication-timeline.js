(() => {
  const width = 1080;
  const axisStart = 282;
  const rightMargin = 12;
  const top = 55;
  const sectionHeight = 36;
  const laneHeight = 51;
  const font = 'Arial, Helvetica, sans-serif';

  // Different stations can share an x coordinate only when their tracks are disjoint.
  function placeYear(stations, center, band) {
    const slots = [];
    const ordered = [...stations].sort((a, b) => (b.last - b.first) - (a.last - a.first));
    for (const station of ordered) {
      let slot = slots.findIndex(items => items.every(other =>
        other.last < station.first || station.last < other.first));
      if (slot === -1) {
        slot = slots.length;
        slots.push([]);
      }
      slots[slot].push(station);
    }
    const step = Math.min(15, band / (slots.length + .35));
    slots.forEach((items, i) => {
      for (const station of items) station.x = center + (i - (slots.length - 1) / 2) * step;
    });
  }

  function labelRows(name) {
    const rows = [''];
    for (const word of name.split(/\s+/)) {
      const i = rows.length - 1;
      const joined = rows[i] ? rows[i] + ' ' + word : word;
      if (rows[i] && joined.length > 25) rows.push(word);
      else rows[i] = joined;
    }
    return rows;
  }

  window.PublicationTimeline = function (svg, visible, ui) {
    const { el } = ui;
    const routes = visible;
    if (!routes.length) {
      ui.setSize(760, 72);
      svg.append(el('text', {
        class: 'pm-empty', x: 12, y: 40, fill: '#585b57', 'font-family': font, 'font-size': 16
      }, ui.lang === 'en' ? 'No papers in these themes for this selection.' : '本次筛选中没有归入这两个研究方向的论文。'));
      return;
    }

    const areas = new Map();
    const laneCenters = [];
    let cursor = top;
    routes.forEach(({ topic }) => {
      const areaKey = topic.area || topic.key;
      if (!areas.has(areaKey)) {
        areas.set(areaKey, { name: topic.areaName || topic.name, top: cursor });
        cursor += sectionHeight;
      }
      if (topic.area) {
        laneCenters.push(cursor + laneHeight / 2);
        cursor += laneHeight;
      } else {
        // An area without subtopics carries its stations in the heading row.
        laneCenters.push(areas.get(areaKey).top + sectionHeight / 2);
      }
    });
    const height = cursor + 12;
    ui.setSize(width, height);

    const byKey = new Map(routes.map(({ topic }, i) => [topic.key, i]));
    const byYear = new Map();
    const stations = [];
    routes.forEach(({ topic, entries }, lane) => {
      for (const paper of entries) {
        const year = Number(paper.year);
        const secondary = byKey.get(paper.secondaryTopic);
        const other = secondary === undefined ? lane : secondary;
        const station = { paper, lane, other, first: Math.min(lane, other), last: Math.max(lane, other), topic };
        if (!byYear.has(year)) byYear.set(year, []);
        byYear.get(year).push(station);
        stations.push(station);
      }
    });
    const firstYear = Math.min(...byYear.keys());
    const lastYear = Math.max(...byYear.keys());
    const band = (width - rightMargin - axisStart) / (lastYear - firstYear + 1);
    const stripeTop = 15;
    const stripeBase = height - 9;
    const background = el('g', { 'aria-hidden': 'true' });
    for (let year = firstYear; year <= lastYear; year++) {
      const x = axisStart + (year - firstYear) * band;
      const center = x + band / 2;
      if ((year - firstYear) % 2 === 0) {
        background.append(el('rect', {
          x, y: stripeTop, width: band, height: stripeBase - stripeTop, fill: '#f1f0eb'
        }));
      }
      if (band >= 36 || year === firstYear || year === lastYear || year % 2 === 0) {
        background.append(el('text', {
          x: center, y: 38, 'text-anchor': 'middle', 'font-family': font,
          'font-size': 14, fill: '#585b57', 'font-weight': 600
        }, year));
      }
      if (byYear.has(year)) placeYear(byYear.get(year), center, band);
    }
    background.append(el('text', {
      x: 18, y: 38, 'font-size': 15, 'font-weight': 600, fill: '#585b57', 'font-family': font
    }, ui.lang === 'en' ? 'Research topic' : '研究主题'));
    background.append(el('text', {
      x: axisStart - 15, y: 38, 'text-anchor': 'end', 'font-family': font,
      'font-size': 13, 'font-weight': 600, fill: '#585b57'
    }, ui.lang === 'en' ? 'Papers' : '篇数'));
    background.append(el('path', {
      d: 'M12 ' + (top - 5) + 'H' + (width - rightMargin),
      fill: 'none', stroke: '#d8d5cd', 'stroke-width': 1
    }));
    for (const area of areas.values()) {
      if (area.top === top) continue;
      background.append(el('path', {
        d: 'M12 ' + area.top + 'H' + (width - rightMargin),
        fill: 'none', stroke: '#d8d5cd', 'stroke-width': 1
      }));
    }
    svg.append(background);

    const transfers = el('g', { 'aria-hidden': 'true', 'pointer-events': 'none' });
    for (const station of stations.filter(s => s.lane !== s.other)) {
      transfers.append(el('path', {
        class: 'pm-transfer', 'data-primary': station.topic.key,
        'data-secondary': routes[station.other].topic.key, 'data-paper': station.paper.id,
        d: 'M' + station.x + ' ' + laneCenters[station.lane] + 'V' + laneCenters[station.other],
        stroke: '#807f78', 'stroke-width': 1.8, fill: 'none'
      }));
    }
    svg.append(transfers);

    for (const [key, area] of areas) {
      area.element = el('g', { class: 'pm-area', 'data-area': key, role: 'group', 'aria-label': area.name });
      area.heading = el('text', {
        x: 18, y: area.top + 24, fill: '#282a28', 'font-family': font, 'font-size': 18,
        'font-weight': 700, 'aria-hidden': 'true'
      }, area.name);
      area.element.append(area.heading);
      svg.append(area.element);
    }

    routes.forEach(({ topic, entries }, lane) => {
      const related = ui.relatedEntries(topic.key, entries);
      const laneStations = stations.filter(s => s.lane === lane || s.other === lane);
      const xs = laneStations.map(s => s.x);
      const start = Math.max(axisStart + 3, Math.min(...xs) - 8);
      const end = Math.min(width - rightMargin - 3, Math.max(...xs) + 8);
      const cy = laneCenters[lane];
      const area = areas.get(topic.area || topic.key);
      const rowHeight = topic.area ? laneHeight : sectionHeight;
      const group = el('g', { class: 'pm-topic', 'data-topic': topic.key, role: 'group', 'aria-label': topic.name });
      const button = el('g', {
        class: 'pm-topic-toggle', role: 'button', tabindex: 0,
        'aria-label': topic.name + ', ' + related.length + (ui.lang === 'en' ? ' publications' : ' 篇论文'),
        'aria-expanded': 'false', 'aria-controls': 'pm-topic-panel'
      });
      button.append(el('rect', {
        x: 12, y: cy - rowHeight / 2 + 2, width: axisStart - 20,
        height: rowHeight - 4, fill: 'transparent'
      }));
      if (topic.area) {
        const lines = labelRows(topic.name);
        const label = el('text', {
          x: 51, 'font-family': font, 'font-size': 15.5, 'font-weight': 500,
          fill: '#282a28', 'aria-hidden': 'true'
        });
        lines.forEach((line, index) => label.append(el('tspan', {
          x: 51, y: cy + 5 + (index - (lines.length - 1) / 2) * 17
        }, line)));
        button.append(el('path', {
          d: 'M27 ' + cy + 'h13', fill: 'none', stroke: topic.color, 'stroke-width': 3.8,
          'stroke-linecap': 'round'
        }), label);
      } else {
        button.append(area.heading);
      }
      const routePath = 'M' + start + ' ' + cy + 'H' + end;
      button.append(el('path', {
        class: 'pm-track', d: routePath, stroke: topic.color, 'stroke-width': 3.6, 'stroke-linecap': 'round'
      }), el('path', { d: routePath, stroke: 'transparent', 'stroke-width': 20 }));
      button.append(el('text', {
        class: 'pm-topic-count', x: axisStart - 15, y: cy + 5, 'text-anchor': 'end',
        'font-family': font, 'font-size': 15, 'font-weight': 600, fill: topic.color, 'aria-hidden': 'true'
      }, entries.length));
      function activate() { ui.showPapers(group, button, topic.name, related, entries.length); }
      button.addEventListener('click', activate);
      button.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          activate();
        }
      });
      group.append(button);

      for (const station of laneStations) {
        const { paper, x } = station;
        const transfer = station.lane !== station.other;
        const title = paper.year + ' · ' + paper.title.textContent.trim();
        if (station.lane !== lane) {
          const port = el('g', {
            class: 'pm-interchange-port', 'data-paper': paper.id, 'aria-hidden': 'true', cursor: 'pointer'
          });
          port.append(el('circle', { cx: x, cy, r: 10, fill: 'transparent' }), el('circle', {
            cx: x, cy, r: 4.8, fill: '#faf9f6', stroke: topic.color, 'stroke-width': 2
          }));
          port.addEventListener('pointerenter', event => ui.showTip(event, title));
          port.addEventListener('pointerleave', ui.hideTip);
          port.addEventListener('click', () => {
            ui.hideTip();
            window.location.hash = paper.id;
          });
          group.append(port);
          continue;
        }
        const link = el('a', {
          class: 'pm-station', href: '#' + paper.id, tabindex: 0,
          'data-year': paper.year, 'aria-label': title
        });
        link.append(el('circle', { cx: x, cy, r: 11, fill: 'transparent' }),
          el('circle', {
            class: 'pm-station-dot', cx: x, cy, r: transfer ? 6 : 4.8,
            fill: '#faf9f6', stroke: topic.color, 'stroke-width': transfer ? 2.8 : 2.1
          }));
        if (transfer) link.append(el('circle', { cx: x, cy, r: 2, fill: topic.color }));
        link.addEventListener('pointerenter', event => ui.showTip(event, title));
        link.addEventListener('pointerleave', ui.hideTip);
        link.addEventListener('focus', () => ui.showTip(link, title));
        link.addEventListener('blur', ui.hideTip);
        link.addEventListener('click', ui.hideTip);
        group.append(link);
      }
      area.element.append(group);
    });
  };
})();
