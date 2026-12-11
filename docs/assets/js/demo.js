(() => {
  'use strict';

  const section = document.getElementById('demo');

  if (!section) {
    return;
  }

  const tracks = [
    {
      title: 'Архивный шум',
      artist: 'Неизвестный исполнитель',
      state: 'deleted',
      duration: 6500,
      length: '3:42',
      coverA: '#58211e',
      coverB: '#ff8178',
      fact: 'Оригинал удалён из каталога. Yunex ищет доступный источник и не даёт воспроизведению остановиться.'
    },
    {
      title: 'Тихая комната',
      artist: 'Неизвестный исполнитель',
      state: 'ok',
      duration: 6500,
      length: '4:08',
      coverA: '#5d4800',
      coverB: '#ffe36a',
      fact: 'Трек доступен в оригинальном источнике. Вмешательство Yunex не требуется.'
    },
    {
      title: 'Молчание',
      artist: 'Неизвестный исполнитель',
      state: 'censored',
      duration: 6500,
      length: '3:17',
      coverA: '#252451',
      coverB: '#aaa9ff',
      fact: 'В каталоге обнаружена изменённая версия. Yunex попробует восстановить оригинальную композицию.'
    },
    {
      title: 'Следы на плёнке',
      artist: 'Неизвестный исполнитель',
      state: 'deleted',
      duration: 6500,
      length: '2:56',
      coverA: '#174332',
      coverB: '#83e2b2',
      fact: 'Источник композиции недоступен. Без Yunex плеер пропустит трек и перейдёт к следующему.'
    },
    {
      title: 'Полутон',
      artist: 'Неизвестный исполнитель',
      state: 'ok',
      duration: 6500,
      length: '3:31',
      coverA: '#49254d',
      coverB: '#e3a2ed',
      fact: 'Композиция воспроизводится штатно. Yunex продолжает работать незаметно в фоне.'
    }
  ];

  const elements = {
    switch: document.getElementById('ymDemoSwitch'),
    switchLabel: document.getElementById('ymDemoSwitchLabel'),
    modeTitle: document.getElementById('ymDemoModeTitle'),

    favorites: document.getElementById('ymDemoFavorites'),
    favoritesPanel: document.getElementById('ymDemoFavoritesPanel'),
    favoritesClose: document.getElementById('ymDemoFavoritesClose'),

    playlist: document.getElementById('ymDemoPlaylist'),
    cover: document.getElementById('ymDemoCover'),
    title: document.getElementById('ymDemoTitle'),
    artist: document.getElementById('ymDemoArtist'),
    status: document.getElementById('ymDemoStatus'),
    fact: document.getElementById('ymDemoFact'),

    currentTime: document.getElementById('ymDemoCurrentTime'),
    totalTime: document.getElementById('ymDemoTotalTime'),
    progress: document.getElementById('ymDemoProgress'),
    fill: document.getElementById('ymDemoProgressFill'),

    mainPlay: document.getElementById('ymDemoMainPlay'),
    previous: document.getElementById('ymDemoPrevious'),
    next: document.getElementById('ymDemoNext'),

    log: document.getElementById('ymDemoLog'),
    explanation: document.getElementById('ymDemoExplanation')
  };

  let currentTrack = 0;
  let enabled = true;
  let playing = true;
  let elapsed = 0;
  let lastFrame = performance.now();
  let resolved = false;
  let failed = false;
  let visible = false;

  function formatSimulationTime(milliseconds) {
    const seconds = Math.max(
      0,
      Math.floor(milliseconds / 1000)
    );

    return `0:${String(seconds).padStart(2, '0')}`;
  }

  function getLogTime() {
    return new Intl.DateTimeFormat('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(new Date());
  }

  function addLog(type, title, message) {
    const line = document.createElement('div');
    line.className = `ym-log-line ${type}`;

    const time = document.createElement('span');
    time.className = 'ym-log-time';
    time.textContent = getLogTime();

    const dot = document.createElement('span');
    dot.className = 'ym-log-dot';
    dot.setAttribute('aria-hidden', 'true');

    const text = document.createElement('span');
    text.className = 'ym-log-message';

    if (title) {
      const strong = document.createElement('strong');
      strong.textContent = title;

      text.append(
        strong,
        document.createTextNode(` · ${message}`)
      );
    } else {
      text.textContent = message;
    }

    line.append(time, dot, text);
    elements.log.prepend(line);

    while (elements.log.children.length > 6) {
      elements.log.lastElementChild.remove();
    }
  }

  function setStatus(text, type = '') {
    elements.status.textContent = text;
    elements.status.className =
      `ym-player-state${type ? ` ${type}` : ''}`;
  }

  function setExplanation(isError) {
    elements.explanation.classList.toggle('error', isError);

    const icon = elements.explanation.querySelector(
      '.ym-terminal-explanation-icon'
    );

    const text = elements.explanation.querySelector('p');

    icon.textContent = isError ? '×' : '✓';

    text.textContent = isError
      ? 'Без Yunex удалённый трек останавливается, и плеер вынужден перейти к следующей композиции.'
      : 'Yunex находит доступный источник и позволяет плейлисту продолжить воспроизведение.';
  }

  function getTrackStatus(track, index) {
    const isActive = index === currentTrack;

    if (isActive && failed) {
      return {
        text: 'UNAVAILABLE',
        className: 'error'
      };
    }

    if (
      isActive &&
      resolved &&
      enabled &&
      track.state !== 'ok'
    ) {
      return {
        text: track.state === 'censored'
          ? 'ORIGINAL'
          : 'RESTORED',
        className: 'restored'
      };
    }

    if (track.state === 'deleted') {
      return {
        text: 'DELETED',
        className: ''
      };
    }

    if (track.state === 'censored') {
      return {
        text: 'CENSORED',
        className: ''
      };
    }

    return {
      text: 'AVAILABLE',
      className: ''
    };
  }

  function renderPlaylist() {
    elements.playlist.replaceChildren();

    tracks.forEach((track, index) => {
      const isActive = index === currentTrack;
      const isUnavailable = isActive && failed;
      const status = getTrackStatus(track, index);

      const button = document.createElement('button');

      button.type = 'button';
      button.dataset.track = String(index);

      button.className = [
        'ym-track',
        isActive ? 'active' : '',
        isUnavailable ? 'unavailable' : ''
      ].filter(Boolean).join(' ');

      if (isActive) {
        button.setAttribute('aria-current', 'true');
      }

      const number = document.createElement('span');
      number.className = 'ym-track-index';
      number.textContent = String(index + 1).padStart(2, '0');

      const main = document.createElement('span');
      main.className = 'ym-track-main';

      const cover = document.createElement('span');
      cover.className = 'ym-track-cover';
      cover.style.setProperty('--cover-a', track.coverA);
      cover.style.setProperty('--cover-b', track.coverB);

      const text = document.createElement('span');
      text.className = 'ym-track-text';

      const title = document.createElement('strong');
      title.textContent = track.title;

      const state = document.createElement('small');
      state.textContent = status.text;

      if (status.className) {
        state.classList.add(status.className);
      }

      text.append(title, state);
      main.append(cover, text);
      button.append(number, main);

      elements.playlist.append(button);
    });
  }

  function updatePlayButton() {
    elements.mainPlay.classList.toggle('playing', playing);

    elements.mainPlay.setAttribute(
      'aria-label',
      playing
        ? 'Поставить на паузу'
        : 'Продолжить воспроизведение'
    );
  }

  function updateProgress() {
    const track = tracks[currentTrack];

    const visibleElapsed = failed
      ? Math.min(elapsed, 700)
      : elapsed;

    const percent = Math.min(
      100,
      visibleElapsed / track.duration * 100
    );

    elements.fill.style.width = `${percent}%`;

    elements.currentTime.textContent =
      formatSimulationTime(visibleElapsed);

    elements.progress.setAttribute(
      'aria-valuenow',
      String(Math.round(percent))
    );
  function loadTrack(index, writeLog = true) {
    currentTrack = (index + tracks.length) % tracks.length;

    elapsed = 0;
    resolved = false;
    failed = false;

    const track = tracks[currentTrack];

    elements.title.textContent = track.title;
    elements.artist.textContent = track.artist;
    elements.totalTime.textContent = track.length;
    elements.fact.textContent = track.fact;

    elements.cover.style.setProperty('--cover-a', track.coverA);
    elements.cover.style.setProperty('--cover-b', track.coverB);
    elements.cover.classList.remove('unavailable');

    setExplanation(false);

    if (track.state === 'ok') {
      setStatus('PLAYING');

      if (writeLog) {
        addLog('', track.title, 'воспроизведение');
      }
    }

    if (track.state === 'deleted') {
      setStatus(
        enabled ? 'ANALYZING' : 'UNAVAILABLE',
        enabled ? '' : 'error'
      );

      if (!enabled) {
        setExplanation(true);
      }

      if (writeLog) {
        addLog(
          'error',
          track.title,
          'удалён из каталога'
        );
      }
    }

    if (track.state === 'censored') {
      setStatus(
        enabled ? 'ANALYZING' : 'CENSORED'
      );

      if (writeLog) {
        addLog(
          'warning',
          track.title,
          enabled
            ? 'обнаружена изменённая версия'
            : 'воспроизводится изменённая версия'
        );
      }
    }

    renderPlaylist();
    updateProgress();
  }

  function resolveTrack() {
    if (resolved) {
      return;
    }

    resolved = true;

    const track = tracks[currentTrack];

    if (track.state === 'deleted') {
      if (enabled) {
        setStatus('RESTORED', 'restored');

        addLog(
          'restored',
          track.title,
          'источник восстановлен'
        );
      } else {
        failed = true;

        setStatus('UNAVAILABLE', 'error');
        elements.cover.classList.add('unavailable');
        setExplanation(true);

        addLog(
          'error',
          track.title,
          'трек будет пропущен'
        );
      }
    }

    if (track.state === 'censored' && enabled) {
      setStatus('ORIGINAL', 'restored');

      addLog(
        'restored',
        track.title,
        'оригинал восстановлен'
      );
    }

    renderPlaylist();
  }

  function nextTrack() {
    loadTrack(currentTrack + 1);
  }

  function previousTrack() {
    if (elapsed > 1800) {
      loadTrack(currentTrack, false);
    } else {
      loadTrack(currentTrack - 1);
    }
  }

  function togglePlayback() {
    playing = !playing;
    updatePlayButton();
  }

  function seek(ratio) {
    const track = tracks[currentTrack];

    elapsed = Math.max(
      0,
      Math.min(1, ratio)
    ) * track.duration;

    resolved = false;
    failed = false;

    elements.cover.classList.remove('unavailable');

    if (track.state === 'deleted') {
      setStatus(
        enabled ? 'ANALYZING' : 'UNAVAILABLE',
        enabled ? '' : 'error'
      );
    } else if (track.state === 'censored') {
      setStatus(
        enabled ? 'ANALYZING' : 'CENSORED'
      );
    } else {
      setStatus('PLAYING');
    }

    if (elapsed >= 650 && track.state !== 'ok') {
      resolveTrack();
    } else {
      renderPlaylist();
    }

    updateProgress();
  }

  function frame(now) {
    const delta = Math.min(now - lastFrame, 100);
    lastFrame = now;

    if (playing && visible && !document.hidden) {
      elapsed += delta;

      const track = tracks[currentTrack];

      if (
        track.state !== 'ok' &&
        elapsed >= 650 &&
        !resolved
      ) {
        resolveTrack();
      }

      const limit = failed
        ? 1900
        : track.duration;

      if (elapsed >= limit) {
        nextTrack();
      } else {
        updateProgress();
      }
    }

    requestAnimationFrame(frame);
  }

  function setFavoritesOpen(isOpen) {
    elements.favoritesPanel.hidden = !isOpen;

    elements.favorites.setAttribute(
      'aria-expanded',
      String(isOpen)
    );
  }

  /* Переключатель Yunex */

  elements.switch.addEventListener('click', () => {
    enabled = !enabled;

    elements.switch.setAttribute(
      'aria-checked',
      String(enabled)
    );

    elements.switchLabel.textContent = enabled
      ? 'Yunex включён'
      : 'Yunex выключен';

    elements.modeTitle.textContent = enabled
      ? 'Yunex защищает воспроизведение'
      : 'Воспроизведение без Yunex';

    addLog(
      enabled ? 'restored' : 'error',
      'Yunex',
      enabled
        ? 'активирован'
        : 'деактивирован'
    );

    loadTrack(currentTrack);
  });

  /* Управление плеером */

  elements.mainPlay.addEventListener(
    'click',
    togglePlayback
  );

  elements.previous.addEventListener(
    'click',
    previousTrack
  );

  elements.next.addEventListener(
    'click',
    nextTrack
  );

  /* Список треков */

  elements.favorites.addEventListener('click', () => {
    const isOpen = elements.favorites.getAttribute(
      'aria-expanded'
    ) === 'true';

    setFavoritesOpen(!isOpen);
  });

  elements.favoritesClose.addEventListener('click', () => {
    setFavoritesOpen(false);
    elements.favorites.focus();
  });

  elements.playlist.addEventListener('click', (event) => {
    const button = event.target.closest('[data-track]');

    if (!button) {
      return;
    }

    loadTrack(Number(button.dataset.track));

    if (window.innerWidth <= 760) {
      setFavoritesOpen(false);
    }
  });

  /* Прогресс воспроизведения */

  elements.progress.addEventListener(
    'pointerdown',
    (event) => {
      const bounds =
        elements.progress.getBoundingClientRect();

      seek(
        (event.clientX - bounds.left) / bounds.width
      );
    }
  );

  elements.progress.addEventListener(
    'keydown',
    (event) => {
      const track = tracks[currentTrack];
      let ratio = elapsed / track.duration;

      if (event.key === 'ArrowLeft') {
        ratio -= 0.1;
      } else if (event.key === 'ArrowRight') {
        ratio += 0.1;
      } else if (event.key === 'Home') {
        ratio = 0;
      } else if (event.key === 'End') {
        ratio = 1;
      } else {
        return;
      }

      event.preventDefault();
      seek(ratio);
    }
  );

  /* Закрытие плейлиста */

  document.addEventListener('keydown', (event) => {
    if (
      event.key === 'Escape' &&
      !elements.favoritesPanel.hidden
    ) {
      setFavoritesOpen(false);
      elements.favorites.focus();
    }
  });

  /* Запуск анимации только при видимом демо */

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          visible = entry.isIntersecting;
          lastFrame = performance.now();
        });
      },
      {
        threshold: 0.08
      }
    );

    observer.observe(section);
  } else {
    visible = true;
  }

  document.addEventListener(
    'visibilitychange',
    () => {
      lastFrame = performance.now();
    }
  );

  /* Инициализация */

  renderPlaylist();
  loadTrack(0);
  updatePlayButton();
  setFavoritesOpen(false);

  requestAnimationFrame(frame);
})();

