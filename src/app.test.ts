import { LayoutOperationTypes, WidgetOperationTypes } from '@openedx/frontend-base';

import { competenciesApp } from './index';

describe('competenciesApp', () => {
  it('declares the Competencies app id and its four Progress tab operations', () => {
    expect(competenciesApp.appId).toBe('org.openedx.frontend.app.competencies');
    expect(competenciesApp.slots).toEqual([
      expect.objectContaining({
        slotId: 'org.openedx.frontend.slot.learning.progressTabCourseCompletion.v1',
        id: 'org.openedx.frontend.widget.competencies.progressPanel.v1',
        op: WidgetOperationTypes.PREPEND,
      }),
      expect.objectContaining({
        slotId: 'org.openedx.frontend.slot.learning.progressTabCertificateStatusSidePanel.v1',
        id: 'org.openedx.frontend.widget.competencies.progressSummary.v1',
        op: WidgetOperationTypes.PREPEND,
      }),
      expect.objectContaining({
        slotId: 'org.openedx.frontend.slot.learning.progressTabCourseCompletion.v1',
        op: LayoutOperationTypes.REPLACE,
      }),
      expect.objectContaining({
        slotId: 'org.openedx.frontend.slot.learning.progressTabCourseGrade.v1',
        op: LayoutOperationTypes.REPLACE,
      }),
    ]);
  });

  it('defaults the progress panel placement to replacement', () => {
    expect(competenciesApp.defaultConfig).toEqual({ PROGRESS_PANEL_PLACEMENT: 'replacement' });
  });
});
