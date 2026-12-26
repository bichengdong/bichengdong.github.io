(() => {
  const section = document.querySelector('.visitors');
  const button = section.querySelector('[data-frame]');
  const status = section.querySelector('.visitors-status');
  const en = section.lang === 'en';

  button.addEventListener('click', () => {
    button.disabled = true;
    status.textContent = en ? 'Loading the live map…' : '正在加载实时地图…';
    const frame = document.createElement('iframe');
    frame.title = en ? 'Live visitor map' : '实时访客地图';
    frame.sandbox = 'allow-scripts allow-top-navigation-by-user-activation';
    frame.referrerPolicy = 'origin';
    frame.src = button.dataset.frame;
    frame.className = 'visitors-loading';

    function finish(ready) {
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      if (!ready) {
        frame.remove();
        button.disabled = false;
        status.textContent = en ? 'The live map is unavailable. Try again later.'
                                : '实时地图暂时无法加载，请稍后重试。';
        return;
      }
      status.textContent = '';
      section.querySelector('.visitors-local').hidden = true;
      section.querySelector('select').hidden = true;
      button.hidden = true;
      frame.className = '';
    }
    function onMessage(event) {
      if (event.source !== frame.contentWindow) return;
      if (event.data === 'visitors:ready') finish(true);
      if (event.data === 'visitors:error') finish(false);
    }
    const timer = setTimeout(() => finish(false), 20000);
    window.addEventListener('message', onMessage);
    section.append(frame);
  });
})();
