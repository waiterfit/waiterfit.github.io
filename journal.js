(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const body = document.body.dataset;
  const prefix = 'waiterfit.';
  const memory = new Map();
  const warning = () => { byId('storage-warning').hidden = false; };
  function get(key) {
    if (memory.has(key)) return memory.get(key);
    try { return localStorage.getItem(prefix + key); }
    catch { warning(); return null; }
  }
  function save(key, value) {
    try {
      localStorage.setItem(prefix + key, value);
      memory.delete(key);
      return true;
    } catch {
      memory.set(key, value);
      warning();
      return false;
    }
  }
  function read(key, fallback) {
    try { return JSON.parse(get(key)) ?? fallback; }
    catch { return fallback; }
  }
  window.journalStorage = { read, save };

  const mode = byId('theme');
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const pref = get('theme');
    const dark = pref === 'dark' || (pref !== 'light' && system.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    mode.title = dark ? '切换到浅色模式' : '切换到深色模式';
    mode.setAttribute('aria-label', mode.title);
    mode.querySelector('use').setAttribute('href', dark ? '#i-sun' : '#i-moon');
    mode.hidden = false;
  }
  applyTheme();
  system.addEventListener('change', applyTheme);
  mode.addEventListener('click', () => {
    save('theme', document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    applyTheme();
  });
  window.addEventListener('storage', e => {
    if (e.key === prefix + 'theme' || !e.key) applyTheme();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) applyTheme(); });

  // 只保存累计次数、当天次数和各页次数，不记录访客身份或访问路径历史。
  function statistics() {
    const date = new Date();
    const today = [date.getFullYear(), date.getMonth()+1, date.getDate()].join('-');
    const positive = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
    const prev = read('visits.v1', {});
    const stats = {
      total: positive(prev.total) + 1,
      day: today,
      daily: (prev.day === today ? positive(prev.daily) : 0) + 1
    };
    const key = 'page.' + body.path;
    const here = positive(read(key, 0)) + 1;
    save('visits.v1', JSON.stringify(stats));
    save(key, String(here));
    byId('visits').textContent = '本浏览器访问 ' + stats.total + ' 次';
    const summary = byId('stats');
    for (const [label, value] of [['全站累计', stats.total], ['今天', stats.daily], ['当前页面累计', here]]) {
      const row = document.createElement('div');
      row.className = 'stat-row';
      const count = document.createElement('b');
      count.textContent = value + ' 次';
      row.append(label, count);
      byId('breakdown').append(row);
    }
    summary.hidden = false;
    document.addEventListener('click', event => {
      if (!summary.contains(event.target)) summary.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && summary.open) {
        summary.open = false;
        summary.querySelector('summary').focus();
      }
    });
  }
  statistics();

  if (body.kind !== 'blog') return;
  const input = byId('search');
  const reset = byId('reset');
  const groups = [...document.querySelectorAll('[data-facet]')];
  const state = { category: '', tag: '' };
  const norm = value => value.normalize('NFKC').toLowerCase().trim();
  const entries = [...document.querySelectorAll('.entry')].map(item => ({
    item, text: norm(item.textContent),
    category: [...item.querySelectorAll('[data-category]')].map(e=>e.dataset.category),
    tag: [...item.querySelectorAll('[data-tag]')].map(e=>e.dataset.tag)
  }));
  function filter(updateUrl) {
    const query = norm(input.value).split(/\s+/).filter(Boolean);
    let count = 0;
    for (const group of groups) {
      for (const option of group.querySelectorAll('button')) {
        option.setAttribute('aria-pressed', String(option.dataset.value === state[group.dataset.facet]));
      }
    }
    for (const entry of entries) {
      const hit = query.every(word => entry.text.includes(word)) &&
        (!state.category || entry.category.includes(state.category)) &&
        (!state.tag || entry.tag.includes(state.tag));
      entry.item.hidden = !hit;
      if (hit) count++;
    }
    byId('total').textContent = '共 ' + count + ' 篇文章';
    byId('no-results').hidden = count !== 0 || !entries.length;
    reset.disabled = !(state.category || state.tag || input.value);
    if (updateUrl && location.protocol !== 'file:') {
      const url = new URL(location.href);
      for (const [key,value] of Object.entries({...state, q:input.value.trim()})) {
        if (value) url.searchParams.set(key,value);
        else url.searchParams.delete(key);
      }
      url.hash = '';
      history.replaceState(null,'',url);
    }
  }
  const params = new URLSearchParams(location.search);
  input.value = (params.get('q') || '').slice(0,150);
  for (const group of groups) {
    const key = group.dataset.facet;
    for (const option of group.querySelectorAll('button')) {
      if (params.get(key) === option.dataset.value) state[key] = option.dataset.value;
      option.addEventListener('click', () => {
        state[key] = state[key] === option.dataset.value ? '' : option.dataset.value;
        filter(true);
      });
    }
  }
  input.addEventListener('input', () => filter(true));
  reset.addEventListener('click', () => {
    input.value = state.category = state.tag = '';
    filter(true);
    input.focus();
  });
  byId('filters').hidden = false;
  filter(false);
  if (location.hash === '#search') input.focus();
  byId('find').addEventListener('click', e => {
    e.preventDefault();
    input.focus();
  });
})();
