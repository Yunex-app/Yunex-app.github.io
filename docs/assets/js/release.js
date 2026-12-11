(() => {
  'use strict';

  const versionElement = document.getElementById('releaseVersion');
  const sizeElement = document.getElementById('releaseSize');
  const dateElement = document.getElementById('releaseDate');
  const yearElement = document.getElementById('currentYear');

  if (yearElement) {
    yearElement.textContent = String(new Date().getFullYear());
  }

  if (!versionElement || !sizeElement || !dateElement) {
    return;
  }

  loadLatestRelease();

  async function loadLatestRelease() {
    try {
      const response = await fetch(
        'https://api.github.com/repos/mlotov/yunex/releases/latest',
        {
          headers: {
            Accept: 'application/vnd.github+json'
          }
        }
      );

      if (!response.ok) {
        throw new Error(`GitHub API: ${response.status}`);
      }

      const release = await response.json();

      if (release.tag_name) {
        versionElement.textContent =
          release.tag_name.replace(/^v/i, '');
      }

      if (release.published_at) {
        dateElement.textContent = new Intl.DateTimeFormat(
          'ru-RU',
          {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
          }
        ).format(new Date(release.published_at));
      }

      const installer = (release.assets || []).find((asset) => {
        return asset.name === 'Yunex-Setup.exe';
      });

      if (installer && installer.size) {
        const size = installer.size / 1024 / 1024;
        sizeElement.textContent = `${size.toFixed(1)} МБ`;
      }
    } catch {
      versionElement.textContent = 'latest';
      sizeElement.textContent = 'GitHub Releases';
      dateElement.textContent = '—';
    }
  }
})();
