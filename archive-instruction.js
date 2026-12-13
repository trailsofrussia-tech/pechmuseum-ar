export function createArchiveInstruction({videoURL, posterURL}) {
  const label = 'Ознакомиться с инструкцией';
  const entry = document.createElement('button');
  entry.type = 'button'; entry.id = 'archive-instruction-open';
  entry.className = 'button secondary archive-instruction-open';
  entry.textContent = label;
  entry.setAttribute('aria-haspopup', 'dialog');
  entry.setAttribute('aria-controls', 'archive-instruction-dialog');
  document.getElementById('archive-intro').append(entry);

  const dialog = document.createElement('dialog');
  dialog.id = 'archive-instruction-dialog'; dialog.className = 'archive-instruction-dialog';
  dialog.setAttribute('aria-labelledby', 'archive-instruction-title');
  dialog.innerHTML = '<div class="archive-instruction-head"><h2 id="archive-instruction-title">Инструкция по работе с аудиогидом</h2><button type="button" class="icon-button" aria-label="Закрыть видеоинструкцию">×</button></div><video controls playsinline preload="none" aria-label="Видеоинструкция по работе с аудиогидом"></video><p class="archive-instruction-status" role="status" aria-live="polite"></p><a class="text-link" target="_blank" rel="noopener">Открыть видео отдельно ↗</a>';
  const video = dialog.querySelector('video');
  video.poster = posterURL;
  dialog.querySelector('a').href = videoURL;
  document.body.append(dialog);
  const status = dialog.querySelector('[role="status"]');
  const close = dialog.querySelector('button');
  let activeZone = '';
  function open(event) {
    if (activeZone !== 'archive-fire') return;
    status.textContent = '';
    for (const media of document.querySelectorAll('audio, video')) {
      if (media !== video) media.pause();
    }
    if (!video.getAttribute('src')) video.src = videoURL;
    if (!dialog.open) dialog.showModal();
    close.focus({preventScroll:true});
    // Keep playback inside the visitor's click, including on mobile Safari.
    const attempt = video.play();
    attempt?.catch(() => {
      if (dialog.open && !video.error) status.textContent = 'Нажмите ▶ в плеере, чтобы запустить инструкцию.';
    });
  }
  entry.addEventListener('click', open);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    video.pause();
    if (activeZone === 'archive-fire') entry.focus({preventScroll:true});
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
  video.addEventListener('playing', () => { status.textContent = ''; });
  video.addEventListener('error', () => {
    status.textContent = 'Не удалось загрузить инструкцию. Попробуйте открыть видео отдельно.';
  });
  window.addEventListener('pagehide', () => video.pause());
  document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); });

  return {
    sync(zone) {
      activeZone = zone;
      if (zone !== 'archive-fire') {
        if (dialog.open) dialog.close();
        video.pause();
        return;
      }

    }
  };
}
