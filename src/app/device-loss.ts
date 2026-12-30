import type { WebGPURenderer } from 'three/webgpu';
import { addElement } from './dom';
import { onLocaleChange, t } from './i18n';
import './device-loss.css';

/** Says so over the game when the GPU is lost, with the reason the browser gives, and offers a reload. */
export function watchDeviceLoss(renderer: WebGPURenderer): void {
  const report = renderer.onDeviceLost;
  let isShown = false;
  renderer.onDeviceLost = (info) => {
    report.call(renderer, info);
    if (isShown) return;
    isShown = true;
    // the mouse has to be free to reach the button
    document.exitPointerLock();
    const notice = addElement(document.body, 'div', 'device-loss');
    notice.setAttribute('role', 'alert');
    const title = addElement(notice, 'h1');
    addElement(notice, 'code', '', [info.api, info.reason, info.message].filter(Boolean).join(' · '));
    const advice = addElement(notice, 'p');
    const reload = addElement(notice, 'button');
    reload.type = 'button';
    reload.addEventListener('click', () => location.reload());
    onLocaleChange(() => {
      title.textContent = t('device-loss.title');
      advice.textContent = t('device-loss.advice');
      reload.textContent = t('device-loss.reload');
    });
  };
}
