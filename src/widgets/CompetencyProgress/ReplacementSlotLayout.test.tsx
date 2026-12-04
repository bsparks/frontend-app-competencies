import { addAppConfigs, initializeMockApp, mergeSiteConfig, Slot } from '@openedx/frontend-base';
import { screen } from '@testing-library/react';

import { progressTabCourseCompletionSlotId, progressTabCourseGradeSlotId } from '@src/constants';
import { competenciesApp } from '@src/index';
import renderWithProviders from '@src/tests/renderWithProviders';

jest.mock('@src/data/apiHooks', () => ({
  useCompetencyCriteriaState: () => {
    throw new Error('layout failed to render');
  },
  useCompetencyCards: () => ({ sections: [], isReady: false }),
}));

const courseId = 'course-v1:edX+DemoX+Demo_Course';

describe('ReplacementSlotLayout', () => {
  let loggingService: { logError: jest.Mock };

  beforeEach(() => {
    ({ loggingService } = initializeMockApp() as unknown as { loggingService: { logError: jest.Mock } });
    mergeSiteConfig({ apps: [{ ...competenciesApp, config: {} }] });
    addAppConfigs();
    // React reports the thrown error to the console as well.
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([progressTabCourseCompletionSlotId, progressTabCourseGradeSlotId])(
    'shows the stock card and logs when the layout throws, in the slot %s',
    (slotId) => {
      renderWithProviders(
        <Slot id={slotId} courseId={courseId} enableProgressGraph>
          <div data-testid="default-content" />
        </Slot>,
        '/progress',
      );

      expect(screen.getByTestId('default-content')).toBeInTheDocument();
      expect(loggingService.logError).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'layout failed to render' }),
        expect.anything(),
      );
    },
  );
});
