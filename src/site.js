// The site works without JavaScript; this only improves navigation.
const menuButton = document.querySelector('[data-menu-toggle]');
const menu = document.querySelector('[data-main-nav]');
if (menuButton && menu) {
  const setMenu = open => {
    menuButton.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
  };
  menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menuButton.focus();
    }
  });
  window.matchMedia('(min-width: 881px)').addEventListener('change', () => setMenu(false));
  document.documentElement.classList.add('js');
}
