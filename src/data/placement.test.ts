import { addAppConfigs, initializeMockApp, mergeSiteConfig } from '@openedx/frontend-base';

import { competenciesApp } from '@src/index';
import { isReplacementPlacement } from './placement';

// mergeSiteConfig does not register app configs; addAppConfigs does.  Registered
// configs outlive a test, so every case sets one, an empty one for "nothing set".
const configure = (config: Record<string, unknown> = {}) => {
  initializeMockApp();
  mergeSiteConfig({ apps: [{ ...competenciesApp, config }] });
  addAppConfigs();
};

describe('isReplacementPlacement', () => {
  it('is replacement when the operator sets nothing', () => {
    configure(undefined);
    expect(isReplacementPlacement()).toBe(true);
  });

  it.each(['replacement', 'banana', '', null, 42])('is replacement for %p', (value) => {
    configure({ PROGRESS_PANEL_PLACEMENT: value });
    expect(isReplacementPlacement()).toBe(true);
  });

  it.each(['above', 'Above', ' ABOVE '])('is above for %p', (value) => {
    configure({ PROGRESS_PANEL_PLACEMENT: value });
    expect(isReplacementPlacement()).toBe(false);
  });

  it('reads the site-wide commonAppConfig', () => {
    initializeMockApp();
    mergeSiteConfig({
      apps: [{ ...competenciesApp, config: {} }],
      commonAppConfig: { PROGRESS_PANEL_PLACEMENT: 'above' },
    });
    addAppConfigs();
    expect(isReplacementPlacement()).toBe(false);
  });
});
