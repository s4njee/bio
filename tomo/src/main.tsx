import { render } from '@solidjs/web';
import { Shell } from './ui/Shell';
import './ui/theme/app.css';

render(() => <Shell />, document.getElementById('root')!);
