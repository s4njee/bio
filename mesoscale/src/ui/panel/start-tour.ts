import { TOUR } from '../../learn/tour';
import type { App } from '../../state/app';

/** Goes to one step of the tour. */
export function startTour(app: App, step = 0): void {
  app.setTour(step);
  app.setTopic('learn');
  app.setPanel(true);
  const { show, running } = TOUR[step]!;
  app.present(show);
  if (running) app.run(true);
}
