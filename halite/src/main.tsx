import { render } from '@solidjs/web';
import './ui/theme/app.css';
import { Shell } from './ui/Shell';

render(() => <Shell />, document.getElementById('root')!);

// Once the app has been open, it also opens without a network.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
