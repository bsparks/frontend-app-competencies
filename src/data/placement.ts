import { getAppConfig } from '@openedx/frontend-base';

import { appId, placementAbove, progressPanelPlacementConfigKey } from '@src/constants';

/**
 * Whether the competency panel replaces Learning's stock progress cards.
 *
 * Reads the `PROGRESS_PANEL_PLACEMENT` app setting.  Returns false only when the
 * value is the string `above`, ignoring case and surrounding whitespace; any
 * other value, including an unset or non-string one, means replacement.
 */
export const isReplacementPlacement = (): boolean => {
  const value = getAppConfig(appId)[progressPanelPlacementConfigKey];
  return !(typeof value === 'string' && value.trim().toLowerCase() === placementAbove);
};
