import { App } from '@openedx/frontend-base';
import { appId, placementReplacement, progressPanelPlacementConfigKey } from '@src/constants';
import slots from '@src/slots';

const app: App = {
  appId,
  slots,
  defaultConfig: {
    [progressPanelPlacementConfigKey]: placementReplacement,
  },
};

export default app;
