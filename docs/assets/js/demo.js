(() => {
  'use strict';

  const section = document.getElementById('demo');

  if (!section) {
    return;
  }

  const tracks = [
    {
      trackId: '109990526',
      albumId: '24375399',
      explicitSrc: 'assets/audio/01-yupi-yo-explicit.mp3',
      cleanSrc: 'assets/audio/01-yupi-yo-clean.mp3',
      title: 'Йупи Йо',
      artist: 'Scally Milano, 163ONMYNECK, MAYOT',
      state: 'censored',
      length: '2:20',
      fact: 'В каталоге — изменённая версия «Йупи Йо». Yunex подменяет источник на восстановленную версию прямо во время воспроизведения.'
    },
    {
      trackId: '70155213',
      albumId: '11828535',
      explicitSrc: 'assets/audio/02-more-explicit.mp3',
      cleanSrc: 'assets/audio/02-more-clean.mp3',
      title: 'Море',
      artist: 'MAYOT, FEDUK',
      state: 'censored',
      length: '3:20',
      cover: 'https://music-avatars.music.yandex.net/get-music-content/2359742/c705e78a.a.11828535-3/200x200',
      fact: 'В каталоге — изменённая версия «Моря». Yunex подменяет источник на восстановленную версию прямо во время воспроизведения.'
    },
    {
      trackId: '48592086',
      albumId: '6623753',
      explicitSrc: 'assets/audio/03-krugom-tonirovan-explicit.mp3',
      cleanSrc: 'assets/audio/03-krugom-tonirovan-clean.mp3',
      title: 'Кругом тонирован',
      artist: 'АК-47',
      state: 'censored',
      length: '3:54',
      fact: 'В каталоге — изменённая версия «Кругом тонирован». Yunex подменяет источник на восстановленную версию прямо во время воспроизведения.'
    },
    {
      trackId: '48592482',
      albumId: '39682701',
      explicitSrc: 'assets/audio/04-piton.mp3',
      title: 'Питон',
      artist: 'Ноггано',
      state: 'ok',
      length: '4:47',
      fact: '«Питон» доступен в оригинальном источнике в каталоге. Вмешательство Yunex не требуется — он продолжает работать незаметно в фоне.'
    },
    {
      trackId: '25319594',
      albumId: '2982824',
      cleanTrackId: '86433203',
      cleanAlbumId: '23064773',
      explicitSrc: 'assets/audio/05-mama-ya-lyublyu-explicit.mp3',
      cleanSrc: 'assets/audio/05-mama-ya-lyublyu-clean.mp3',
      title: 'Мама, я люблю',
      artist: 'Anacondaz',
      state: 'censored',
      length: '3:45',
      fact: 'В каталоге — изменённая версия «Мама, я люблю». Yunex подменяет источник на восстановленную версию прямо во время воспроизведения.'
    }
  ];

  const ui = {
    console: document.getElementById('ymDemoConsole'),
    playlist: document.getElementById('ymDemoPlaylist'),
    switch: document.getElementById('ymDemoSwitch'),
    switchLabel: document.getElementById('ymDemoSwitchLabel'),
    modeTitle: document.getElementById('ymDemoModeTitle'),
    title: document.getElementById('ymDemoTitle'),
    artist: document.getElementById('ymDemoArtist'),
    fact: document.getElementById('ymDemoFact'),
    sourceLink: document.getElementById('ymDemoSourceLink'),
    state: document.getElementById('ymDemoState'),
    status: document.getElementById('ymDemoStatus'),
    play: document.getElementById('ymDemoMainPlay'),
    previous: document.getElementById('ymDemoPrevious'),
    next: document.getElementById('ymDemoNext'),
    progress: document.getElementById('ymDemoProgress'),
    fill: document.getElementById('ymDemoProgressFill'),
    currentTime: document.getElementById('ymDemoCurrentTime'),
    totalTime: document.getElementById('ymDemoTotalTime'),
    log: document.getElementById('ymDemoLog'),
    explanation: document.getElementById('ymDemoExplanation'),
    waveform: document.getElementById('ymDemoWaveform'),
    embed: document.getElementById('ymDemoEmbed'),
    audio: document.getElementById('ymDemoAudio')
  };

  const audio = ui.audio;

  let currentTrack = 0;
  let enabled = true;
  let resolved = false;
  let resolveTimer = 0;
  let mode = 'embed';
  let pendingSeek = null;
  let pendingPlay = false;

  const localFailed = new Set();

  const waveValues = [
    12, 28, 45, 22, 57, 38, 18, 52, 61, 32,
    15, 42, 58, 26, 48, 63, 35, 19, 51, 29,
    60, 39, 23, 55, 33, 16, 46, 62, 25, 40,
    54, 30, 17, 49, 59, 36, 21, 44, 56, 27,
    41, 64, 34, 20, 47, 53, 31, 14, 43, 57
  ];

  function createWaveform() {
    if (!ui.waveform) {
      return;
    }

    const fragment = document.createDocumentFragment();

    waveValues.forEach((value, index) => {
      const bar = document.createElement('i');

      bar.style.setProperty('--wave', value);
      bar.style.setProperty('--i', index);

      fragment.append(bar);
    });

    ui.waveform.replaceChildren(fragment);
  }

  function pageUrl(track) {
    return `https://music.yandex.ru/album/${track.albumId}/track/${track.trackId}`;
  }

  function embedUrl(track) {
    if (!enabled && track.cleanTrackId) {
      return `https://music.yandex.ru/iframe/#track/${track.cleanTrackId}/${track.cleanAlbumId}`;
    }

    return `https://music.yandex.ru/iframe/#track/${track.trackId}/${track.albumId}`;
  }

  function syncEmbed(track) {
    if (!ui.embed) {
      return;
    }

    const url = embedUrl(track);

    if (ui.embed.getAttribute('src') !== url) {
      ui.embed.src = url;
    }
  }

  function localSrc(track) {
    return enabled ? track.explicitSrc : (track.cleanSrc || track.explicitSrc);
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) {
      return tracks[currentTrack]?.length || '0:00';
    }

    const total = Math.floor(seconds);
    const minutes = Math.floor(total / 60);
    const rest = total % 60;

    return `${minutes}:${String(rest).padStart(2, '0')}`;
  }

  function setMode(nextMode) {
    mode = nextMode;
    section.classList.toggle('demo-embed-mode', mode === 'embed');
  }

  function isPlayingNow() {
    return mode === 'local' && !!audio && !audio.paused;
  }

  function updatePlayButton() {
    if (!ui.play) {
      return;
    }

    const playingNow = isPlayingNow();

    ui.play.textContent = playingNow ? 'Ⅱ' : '▶';
    ui.play.setAttribute(
      'aria-label',
      playingNow ? 'Поставить на паузу' : 'Продолжить воспроизведение'
    );
    ui.console?.classList.toggle('paused', !playingNow);
  }

  function updateProgress() {
    if (!ui.fill || !ui.currentTime || !ui.totalTime) {
      return;
    }

    if (mode !== 'local' || !audio || !Number.isFinite(audio.duration) || audio.duration <= 0) {
      ui.fill.style.width = '0%';
      ui.currentTime.textContent = '0:00';
      ui.totalTime.textContent = tracks[currentTrack]?.length || '0:00';
      ui.progress?.setAttribute('aria-valuenow', '0');
      return;
    }

    const percent = Math.min(100, (audio.currentTime / audio.duration) * 100);

    ui.fill.style.width = `${percent}%`;
    ui.currentTime.textContent = formatTime(audio.currentTime);
    ui.totalTime.textContent = formatTime(audio.duration);
    ui.progress?.setAttribute('aria-valuenow', String(Math.round(percent)));
  }

  function playAudio() {
    if (!audio) {
      return;
    }

    audio.play().catch(() => updatePlayButton());
  }

  function applyAudioSource(track, { seek = 0, autoplay = false } = {}) {
    if (!audio || !track.explicitSrc || localFailed.has(currentTrack)) {
      setMode('embed');
      syncEmbed(track);
      updatePlayButton();
      updateProgress();
      return false;
    }

    setMode('local');

    const src = localSrc(track);
    pendingSeek = seek;
    pendingPlay = autoplay;

    if (audio.getAttribute('src') !== src) {
      audio.src = src;
    } else if (audio.readyState >= 1) {
      audio.currentTime = seek;
      pendingSeek = null;
      updateProgress();

      if (pendingPlay) {
        pendingPlay = false;
        playAudio();
      }
    }

    updatePlayButton();
    return true;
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
    const strong = document.createElement('strong');
    strong.textContent = title
      ? `${getLogTime()} / ${title}: `
      : `${getLogTime()} / SYSTEM: `;

    ui.log.className = `lab-log ${type}`;
    ui.log.replaceChildren(
      strong,
      document.createTextNode(message)
    );
  }

  function setStatus(text, type = '') {
    ui.status.textContent = text;
    ui.state?.classList.toggle(
      'error',
      type === 'error' || text === 'CENSORED' || text === 'UNAVAILABLE'
    );
  }

  function setExplanation(modeName) {
    const isOn = modeName === 'on';

    ui.explanation.classList.toggle('error', !isOn);

    const icon = ui.explanation.querySelector(
      '.ym-terminal-explanation-icon'
    );

    const text = ui.explanation.querySelector('p');

    icon.textContent = isOn ? '✓' : '×';

    text.textContent = isOn
      ? 'В настоящем приложении Yunex подменяет источник на уровне file-info. В демо играет локальный файл из assets/audio, а если его нет — виджет Яндекс Музыки.'
      : 'Без Yunex воспроизводится цензурная версия: локальный clean-файл или версия из каталога в виджете.';
  }

  function getTrackStatus(track, index) {
    if (index === currentTrack && resolved && enabled && track.state === 'censored') {
      return 'ORIGINAL RESTORED';
    }

    if (track.state === 'censored') {
      return 'CENSORED';
    }

    return 'AVAILABLE';
  }

  function renderPlaylist() {
    const fragment = document.createDocumentFragment();

    tracks.forEach((track, index) => {
      const button = document.createElement('button');

      button.type = 'button';
      button.dataset.track = String(index);
      button.className = `lab-track${index === currentTrack ? ' active' : ''}`;

      if (index === currentTrack) {
        button.setAttribute('aria-current', 'true');
      }

      const number = document.createElement('span');
      number.className = 'lab-track-index';
      number.textContent = String(index + 1).padStart(2, '0');

      const copy = document.createElement('span');

      const title = document.createElement('strong');
      title.textContent = track.title;

      const state = document.createElement('small');
      state.textContent = getTrackStatus(track, index);

      copy.append(title, state);

      const duration = document.createElement('span');
      duration.className = 'lab-track-duration';
      duration.textContent = track.length;

      button.append(number, copy, duration);
      fragment.append(button);
    });

    ui.playlist.replaceChildren(fragment);
  }

  function scheduleResolve() {
    window.clearTimeout(resolveTimer);

    resolveTimer = window.setTimeout(() => {
      if (!enabled || tracks[currentTrack].state !== 'censored') {
        return;
      }

      resolved = true;
      setStatus('ORIGINAL RESTORED');

      const track = tracks[currentTrack];
      let message = 'оригинал восстановлен · симуляция подмены file-info';

      if (mode === 'local') {
        message = 'антицензурная версия · локальный файл';
      } else if (track.cleanTrackId) {
        message = 'официальная explicit-версия в виджете';
      }

      addLog('restored', track.title, message);
      renderPlaylist();
    }, 650);
  }

  function refreshAfterToggle() {
    window.clearTimeout(resolveTimer);
    resolved = false;

    const track = tracks[currentTrack];

    if (mode === 'local' && audio) {
      const wasPlaying = !audio.paused;
      const position = audio.currentTime || 0;

      applyAudioSource(track, { seek: position, autoplay: wasPlaying });
    } else if (track.cleanTrackId) {
      syncEmbed(track);

      if (!enabled) {
        addLog('warning', track.title, 'официальная clean-версия в виджете');
      }
    }

    if (track.state === 'ok') {
      setStatus(mode === 'local' ? 'PLAYING' : 'AVAILABLE');
      setExplanation(enabled ? 'on' : 'off');
      renderPlaylist();
      return;
    }

    if (enabled) {
      setStatus('ANALYZING');
      setExplanation('on');
      renderPlaylist();
      scheduleResolve();
    } else {
      setStatus('CENSORED');
      setExplanation('off');

      if (mode === 'local') {
        addLog('warning', track.title, 'цензурная версия · локальный файл');
      }

      renderPlaylist();
    }
  }

  function loadTrack(index, writeLog = true, autoplay = false) {
    window.clearTimeout(resolveTimer);
    resolved = false;

    currentTrack = (index + tracks.length) % tracks.length;

    const track = tracks[currentTrack];

    ui.title.textContent = track.title;
    ui.artist.textContent = track.artist;
    ui.totalTime.textContent = track.length;
    ui.fact.textContent = track.fact;

    if (ui.sourceLink) {
      ui.sourceLink.href = pageUrl(track);
    }

    applyAudioSource(track, { seek: 0, autoplay });

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artist
        });
      } catch {
        navigator.mediaSession.metadata = null;
      }
    }

    if (track.state === 'ok') {
      setStatus(mode === 'local' ? 'PLAYING' : 'AVAILABLE');
      setExplanation(enabled ? 'on' : 'off');

      if (writeLog) {
        addLog(
          '',
          track.title,
          mode === 'local'
            ? 'доступен в каталоге · локальный файл'
            : 'доступен в каталоге · звук — виджет Яндекса'
        );
      }
    } else if (enabled) {
      setStatus('ANALYZING');
      setExplanation('on');

      if (writeLog) {
        addLog('warning', track.title, 'изменённая версия в каталоге');
      }

      scheduleResolve();
    } else {
      setStatus('CENSORED');
      setExplanation('off');

      if (writeLog) {
        addLog(
          'warning',
          track.title,
          mode === 'local'
            ? 'воспроизводится цензурная версия · локальный файл'
            : 'воспроизводится версия из каталога'
        );
      }
    }

    renderPlaylist();
    updateProgress();
    updatePlayButton();
  }

  function nextTrack() {
    loadTrack(currentTrack + 1, true, true);
  }

  function previousTrack() {
    if (mode === 'local' && audio && audio.currentTime > 3) {
      loadTrack(currentTrack, false, true);
      return;
    }

    loadTrack(currentTrack - 1, true, true);
  }

  function togglePlayback() {
    if (mode !== 'local' || !audio) {
      return;
    }

    if (audio.paused) {
      playAudio();
    } else {
      audio.pause();
    }
  }

  function seek(ratio) {
    if (mode !== 'local' || !audio || !Number.isFinite(audio.duration)) {
      return;
    }

    audio.currentTime = Math.max(0, Math.min(1, ratio)) * audio.duration;
    updateProgress();
  }

  if (audio) {
    audio.addEventListener('loadedmetadata', () => {
      if (pendingSeek !== null && Number.isFinite(audio.duration)) {
        audio.currentTime = Math.min(pendingSeek, audio.duration);
      }

      pendingSeek = null;
      updateProgress();

      if (pendingPlay) {
        pendingPlay = false;
        playAudio();
      }
    });

    audio.addEventListener('timeupdate', updateProgress);
    audio.addEventListener('play', updatePlayButton);
    audio.addEventListener('pause', updatePlayButton);

    audio.addEventListener('ended', () => {
      if (mode === 'local') {
        nextTrack();
      }
    });

    audio.addEventListener('error', () => {
      if (mode !== 'local') {
        return;
      }

      localFailed.add(currentTrack);
      pendingSeek = null;
      pendingPlay = false;
      setMode('embed');
      syncEmbed(tracks[currentTrack]);
      addLog('warning', tracks[currentTrack].title, 'локальный файл не найден · виджет Яндекса');
      updatePlayButton();
      updateProgress();
      renderPlaylist();
    });
  }

  ui.switch.addEventListener('click', () => {
    enabled = !enabled;

    ui.switch.setAttribute(
      'aria-checked',
      String(enabled)
    );

    ui.switchLabel.textContent = enabled
      ? 'Yunex включён'
      : 'Yunex выключен';

    ui.modeTitle.textContent = enabled
      ? 'Yunex защищает воспроизведение'
      : 'Воспроизведение без Yunex';

    addLog(
      enabled ? 'restored' : 'error',
      'Yunex',
      enabled
        ? 'активирован'
        : 'деактивирован'
    );

    refreshAfterToggle();
  });

  ui.play?.addEventListener('click', togglePlayback);
  ui.previous.addEventListener('click', previousTrack);
  ui.next.addEventListener('click', nextTrack);

  ui.playlist.addEventListener('click', (event) => {
    const button = event.target.closest('[data-track]');

    if (!button) {
      return;
    }

    loadTrack(Number(button.dataset.track), true, true);
  });

  ui.progress?.addEventListener('pointerdown', (event) => {
    const bounds = ui.progress.getBoundingClientRect();

    seek((event.clientX - bounds.left) / bounds.width);
  });

  ui.progress?.addEventListener('keydown', (event) => {
    if (mode !== 'local' || !audio || !Number.isFinite(audio.duration)) {
      return;
    }

    let seconds = audio.currentTime;

    if (event.key === 'ArrowLeft') {
      seconds -= 5;
    } else if (event.key === 'ArrowRight') {
      seconds += 5;
    } else if (event.key === 'Home') {
      seconds = 0;
    } else if (event.key === 'End') {
      seconds = audio.duration;
    } else {
      return;
    }

    event.preventDefault();
    seek(seconds / audio.duration);
  });

  ui.console?.addEventListener('keydown', (event) => {
    if (
      event.code === 'Space' &&
      !event.target.closest('a, button, [role="slider"]')
    ) {
      event.preventDefault();
      togglePlayback();
    }
  });

  createWaveform();
  renderPlaylist();
  loadTrack(0, false);
  updatePlayButton();
})();
