import fullscreenEnterIcon from '../icons/fullscreen-enter.svg?raw';
import fullscreenExitIcon from '../icons/fullscreen-exit.svg?raw';
import menuIcon from '../icons/menu.svg?raw';
import volumeOffIcon from '../icons/volume-off.svg?raw';
import volumeOnIcon from '../icons/volume-on.svg?raw';
import { isAudioMuted, toggleMute } from './audio';
import { getLocale, onLocaleChange, setLocale, t, type Locale } from './i18n';
import { createMenu, type MenuContent } from './menu';
import './toolbar.css';

const SEGMENTS: Locale[] = ['de', 'en'];

/** Language, audio, fullscreen and menu in the top right corner. */
export function createToolbar(content: MenuContent): void {
  const root = document.createElement('div');
  root.className = 'toolbar';
  document.body.append(root);
  const menu = createMenu(content);

  const createButton = (parent: HTMLElement, onClick: () => void): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'toolbar-button';
    button.addEventListener('click', (event) => {
      onClick();
      // a focused button would swallow the space bar of the game
      if (event.detail > 0) button.blur();
    });
    parent.append(button);
    return button;
  };

  const language = document.createElement('div');
  language.className = 'toolbar-segment';
  language.setAttribute('role', 'group');
  root.append(language);
  const segments = SEGMENTS.map((locale) => {
    const button = createButton(language, () => setLocale(locale));
    button.textContent = locale.toUpperCase();
    button.lang = locale;
    return button;
  });

  const audio = createButton(root, () => {
    toggleMute();
    render();
  });
  const fullscreen = createButton(root, () => {
    void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  });
  fullscreen.hidden = !document.fullscreenEnabled;
  const menuButton = createButton(root, () => {
    menu.toggle();
    if (menu.isOpen()) document.exitPointerLock();
  });
  menuButton.innerHTML = menuIcon;

  const label = (button: HTMLButtonElement, text: string): void => {
    button.setAttribute('aria-label', text);
    button.title = text;
  };

  function render(): void {
    const isMuted = isAudioMuted();
    const isFullscreen = document.fullscreenElement !== null;
    language.setAttribute('aria-label', t('toolbar.language'));
    segments.forEach((button, i) => button.setAttribute('aria-pressed', String(SEGMENTS[i] === getLocale())));
    audio.innerHTML = isMuted ? volumeOffIcon : volumeOnIcon;
    label(audio, t(isMuted ? 'toolbar.unmute' : 'toolbar.mute'));
    fullscreen.innerHTML = isFullscreen ? fullscreenExitIcon : fullscreenEnterIcon;
    label(fullscreen, t(isFullscreen ? 'toolbar.fullscreen-exit' : 'toolbar.fullscreen-enter'));
    label(menuButton, t('toolbar.menu'));
  }

  document.addEventListener('fullscreenchange', render);
  onLocaleChange(render);
}
