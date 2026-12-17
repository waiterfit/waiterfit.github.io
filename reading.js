(() => {
  'use strict';
  const {read, save} = window.journalStorage;
  const id = key => document.getElementById(key);
  const key = 'response.v1.' + document.body.dataset.path;
  const like = id('like');
  const message = id('message');
  const status = id('notice');
  function current() {
    const data = read(key, {});
    return {
      liked: data.liked === true,
      comments: Array.isArray(data.comments) ? data.comments.filter(c =>
        c && typeof c.body === 'string' && Number.isSafeInteger(c.time) && c.time > 0 && c.time <= 8.64e15
      ) : []
    };
  }
  function update(data, text) {
    const stored = save(key,JSON.stringify(data));
    status.textContent = stored ? text : '浏览器无法保存数据，本次更改仅在当前页面有效。';
    render();
  }
  function render() {
    const data = current();
    like.setAttribute('aria-pressed', String(data.liked));
    like.querySelector('span').textContent = data.liked ? '已点赞 · 1' : '点赞 · 0';
    id('count').textContent = String(data.comments.length);
    const list = id('comments');
    list.replaceChildren();
    for (const item of data.comments) {
      const row = document.createElement('li');
      const info = document.createElement('div');
      info.className = 'reply-info';
      const date = new Date(item.time);
      const time = document.createElement('time');
      time.dateTime = date.toISOString();
      time.textContent = '我 · ' + date.toLocaleString('zh-CN',{hour12:false});
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '删除';
      remove.addEventListener('click', () => {
        if (!confirm('要删除这条本地评论吗？')) return;
        const latest = current();
        const index = latest.comments.findIndex(c => c.time === item.time && c.body === item.body);
        if (index >= 0) latest.comments.splice(index,1);
        update(latest,'已删除本地评论。');
        message.focus();
      });
      const body = document.createElement('p');
      body.textContent = item.body;
      info.append(time,remove);
      row.append(info,body);
      list.append(row);
    }
  }
  like.addEventListener('click', () => {
    const data = current();
    data.liked = !data.liked;
    update(data,data.liked ? '已在本机点赞。' : '已取消点赞。');
  });
  id('reply').addEventListener('submit', event => {
    event.preventDefault();
    const body = message.value.trim();
    if (!body || body.length > 1000) {
      status.textContent = '请输入 1 到 1000 个字符。';
      message.focus();
      return;
    }
    const data = current();
    data.comments.unshift({time:Date.now(), body});
    update(data,'已保存到本浏览器。');
    message.value = '';
  });
  window.addEventListener('storage', e => {
    if (!e.key || e.key === 'waiterfit.' + key) render();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) render(); });
  id('responses').hidden = false;
  render();
})();
