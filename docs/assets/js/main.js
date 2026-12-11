(() => {
  'use strict';

  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  initReveal();
  initMobileMenu();

  function initReveal() {
    const elements = document.querySelectorAll('.reveal');

    if (!('IntersectionObserver' in window) || reduceMotion) {
      elements.forEach((element) => {
        element.classList.add('visible');
      });

      return;
    }

    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }

        entry.target.classList.add('visible');
        currentObserver.unobserve(entry.target);
      });
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -35px'
    });

    elements.forEach((element) => {
      observer.observe(element);
    });
  }

  function initMobileMenu() {
    const menuButton = document.getElementById('menuButton');
    const navigation = document.getElementById('navigation');

    if (!menuButton || !navigation) {
      return;
    }

    function closeMenu() {
      navigation.classList.remove('open');
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Открыть меню');
    }

    menuButton.addEventListener('click', () => {
      const willOpen = !navigation.classList.contains('open');

      navigation.classList.toggle('open', willOpen);
      menuButton.setAttribute('aria-expanded', String(willOpen));
      menuButton.setAttribute(
        'aria-label',
        willOpen ? 'Закрыть меню' : 'Открыть меню'
      );
    });

    navigation.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', (event) => {
      if (
        event.key === 'Escape' &&
        navigation.classList.contains('open')
      ) {
        closeMenu();
        menuButton.focus();
      }
    });

    document.addEventListener('click', (event) => {
      if (
        navigation.classList.contains('open') &&
        !navigation.contains(event.target) &&
        !menuButton.contains(event.target)
      ) {
        closeMenu();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 820) {
        closeMenu();
      }
    });
  }
})();
