(() => {
  const root = document.getElementById('publication-map');
  if (!root || typeof window.PublicationTimeline !== 'function') return;
  const plot = root.querySelector('[data-pub-plot]');
  const panel = root.querySelector('[data-pub-panel]');
  const panelTitle = root.querySelector('[data-pub-panel-title]');
  const panelList = root.querySelector('[data-pub-panel-list]');
  const tip = root.querySelector('[data-pub-tip]');
  const lang = root.dataset.lang;
  const en = lang === 'en';
  const papers = new Map();
  for (const element of document.querySelectorAll('li.pub-entry[id][data-language="en"]')) {
    const title = element.querySelector('.pub-title');
    if (!title) continue;
    // The publication list bolds Dong's name for first or corresponding authorship, including shared roles.
    const lead = [...element.querySelectorAll('strong')].some(author =>
      (author.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING) &&
      ['Dong, B.-C.', '董必成'].includes(author.textContent.trim()));
    if (!lead) continue;
    papers.set(element.id, { id: element.id, year: element.dataset.year, title });
  }
  if (!papers.size) return;

  const config = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
  const assigned = new Set();
  const topics = config.flatMap(area => area.topics.map(topic => {
    const entries = [];
    for (const id of topic.ids) {
      if (!papers.has(id) || assigned.has(id)) continue;
      assigned.add(id);
      entries.push(papers.get(id));
    }
    for (const id of topic.related_ids || []) {
      if (papers.has(id)) papers.get(id).secondaryTopic = topic.key;
    }
    for (const id of topic.field_ids || []) {
      if (papers.has(id)) papers.get(id).fieldSurvey = true;
    }
    return { name: topic.en, key: topic.key, color: topic.color, area: area.key, areaName: area.en, entries };
  }));
  const otherPapers = Array.from(papers.values()).filter(paper => !assigned.has(paper.id));
  if (otherPapers.length) {
    topics.push({ key: 'others', name: 'others', color: '#666861', entries: otherPapers });
  }

  const timelineTitle = en ? 'Research timeline' : '研究时间线';
  let selected;

  function el(name, attrs, text) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attrs || {})) element.setAttribute(key, value);
    if (text !== undefined) element.textContent = text;
    return element;
  }

  let keyboardTip;
  function hideTip() {
    tip.hidden = true;
    keyboardTip = null;
  }
  function showTip(anchor, text) {
    if (!anchor || !text) return;
    const target = anchor.currentTarget || anchor;
    const bounds = target.getBoundingClientRect();
    const hasPointer = Number.isFinite(anchor.clientX) && (anchor.clientX !== 0 || anchor.clientY !== 0);
    keyboardTip = hasPointer ? null : { target, text };
    const px = hasPointer ? anchor.clientX : (bounds.left + bounds.right) / 2;
    const py = hasPointer ? anchor.clientY : bounds.top;
    const container = root.getBoundingClientRect();
    tip.textContent = text;
    tip.hidden = false;
    const x = Math.max(4, Math.min(px - container.left + 10, container.width - tip.offsetWidth - 4));
    let y = py - container.top - tip.offsetHeight - 10;
    if (py - tip.offsetHeight - 10 < 0) y = py - container.top + 14;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }
  function updateTipOnScroll() {
    if (!keyboardTip) return hideTip();
    const { target, text } = keyboardTip;
    const node = target.getBoundingClientRect();
    const frame = plot.getBoundingClientRect();
    const offscreen = node.bottom < 0 || node.top > window.innerHeight ||
      node.right < frame.left || node.left > frame.right;
    if (offscreen) tip.hidden = true;
    else showTip(target, text);
  }
  plot.addEventListener('scroll', updateTipOnScroll);
  window.addEventListener('scroll', updateTipOnScroll, { passive: true });

  function highlightTransfers(topic) {
    const svg = plot.querySelector('svg');
    if (!svg) return;
    const key = topic?.dataset.topic;
    svg.classList.toggle('pm-route-emphasis', Boolean(key));
    for (const path of svg.querySelectorAll('.pm-transfer')) {
      path.classList.toggle('is-related', path.dataset.primary === key || path.dataset.secondary === key);
    }
  }
  for (const [enter, leave] of [['pointerover', 'pointerout'], ['focusin', 'focusout']]) {
    plot.addEventListener(enter, event => {
      const group = event.target.closest('.pm-topic');
      if (group && !group.contains(event.relatedTarget)) highlightTransfers(group);
    });
    plot.addEventListener(leave, event => {
      const group = event.target.closest('.pm-topic');
      if (group && !group.contains(event.relatedTarget)) highlightTransfers(selected?.group);
    });
  }

  function clearSelection(restoreFocus = false) {
    if (!selected) return;
    const { group, button } = selected;
    selected = null;
    highlightTransfers();
    group?.classList.remove('is-selected');
    group?.ownerSVGElement.classList.remove('pm-has-selection');
    button.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    panelList.replaceChildren();
    if (restoreFocus) button.focus();
  }

  function showPapers(group, button, label, entries, primaryCount = entries.length) {
    hideTip();
    const wasSelected = selected?.button === button;
    clearSelection();
    if (wasSelected) return;
    selected = { group, button };
    highlightTransfers(group);
    group?.classList.add('is-selected');
    group?.ownerSVGElement.classList.add('pm-has-selection');
    button.setAttribute('aria-expanded', 'true');
    const sorted = [...new Set(entries)].sort((a, b) => Number(b.year) - Number(a.year));
    const relatedCount = sorted.length - primaryCount;
    const detail = relatedCount ? (en ? primaryCount + ' primary, ' + relatedCount + ' related' :
      primaryCount + ' 篇以此为主，' + relatedCount + ' 篇涉及此主题') : String(primaryCount);
    panelTitle.textContent = label + ' · ' + detail;
    for (const paper of sorted) {
      const item = document.createElement('li');
      const year = document.createElement('span');
      year.className = 'pm-paper-year';
      year.textContent = paper.year;
      const link = document.createElement('a');
      link.href = '#' + paper.id;
      link.append(paper.title.cloneNode(true));
      const description = document.createElement('span');
      description.append(link);
      if (group?.dataset.topic === 'invasion-studies') {
        const design = document.createElement('span');
        design.className = 'pm-study-type';
        design.textContent = paper.fieldSurvey ? (en ? 'Field survey' : '野外调查') :
          (en ? 'Controlled experiment' : '控制实验');
        description.append(' ', design);
      }
      item.append(year, description);
      panelList.append(item);
    }
    panel.hidden = false;
    panelTitle.focus({ preventScroll: true });
    panelTitle.scrollIntoView({ block: 'nearest' });
  }
  root.querySelector('[data-pub-panel-close]').addEventListener('click', () => clearSelection(true));
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      hideTip();
      clearSelection(true);
    }
  });

  const visible = topics.filter(topic => topic.entries.length).map(topic => ({ topic, entries: topic.entries }));
  const thematic = visible.flatMap(row => row.entries);
  const svg = el('svg', { role: 'group', 'aria-label': timelineTitle });
  function setSize(width, height) {
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
  }
  setSize(1080, 600);
  svg.append(el('rect', { width: '100%', height: '100%', fill: '#faf9f6', 'aria-hidden': 'true' }));
  const relatedEntries = (key, primary) =>
    [...new Set([...primary, ...thematic.filter(paper => paper.secondaryTopic === key)])];
  const ui = { el, lang, setSize, showPapers, showTip, hideTip, relatedEntries };
  plot.append(svg);
  try {
    window.PublicationTimeline(svg, visible, ui);
  } catch (error) {
    svg.remove();
    throw error;
  }
  plot.replaceChildren(svg);
  for (const button of svg.querySelectorAll('.pm-topic-toggle')) {
    button.setAttribute('aria-controls', panel.id);
    button.setAttribute('aria-expanded', 'false');
  }
})();
