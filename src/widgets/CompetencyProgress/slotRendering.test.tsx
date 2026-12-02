import { initializeMockApp, mergeSiteConfig, Slot } from '@openedx/frontend-base';
import { screen } from '@testing-library/react';

import { progressTabCertificateStatusSidePanelSlotId, progressTabCourseCompletionSlotId } from '@src/constants';
import { competenciesApp } from '@src/index';
import renderAtProgressRoute from '@src/tests/renderAtProgressRoute';

const courseId = 'course-v1:edX+DemoX+Demo_Course';

// Neither element contains the other, so "second follows first" is exactly
// DOCUMENT_POSITION_FOLLOWING, with no other bit set.
const expectBefore = (first: HTMLElement, second: HTMLElement) => {
  expect(first.compareDocumentPosition(second)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
};

describe('CompetencyProgress widgets rendered through their slots', () => {
  beforeEach(() => {
    initializeMockApp();
    mergeSiteConfig({ apps: [competenciesApp] });
  });

  it('puts the panel before the default content of the main column slot', () => {
    renderAtProgressRoute(
      <Slot id={progressTabCourseCompletionSlotId} courseId={courseId} enableProgressGraph>
        <div data-testid="default-content" />
      </Slot>,
      '/progress',
    );

    const defaultContent = screen.getByTestId('default-content');
    expectBefore(screen.getByText('Competency progress will appear here.'), defaultContent);
    expectBefore(screen.getByText(`Course: ${courseId}`), defaultContent);
  });

  it('puts the summary before the default content of the side panel slot', () => {
    renderAtProgressRoute(
      <Slot id={progressTabCertificateStatusSidePanelSlotId} courseId={courseId}>
        <div data-testid="default-content" />
      </Slot>,
      '/progress',
    );

    const defaultContent = screen.getByTestId('default-content');
    expectBefore(screen.getByText('A competency summary will appear here.'), defaultContent);
    expectBefore(screen.getByText(`Course: ${courseId}`), defaultContent);
  });

  it('renders the panel when the progress graph is off and the slot has no default content', () => {
    renderAtProgressRoute(
      <Slot id={progressTabCourseCompletionSlotId} courseId={courseId} enableProgressGraph={false} />,
      '/progress',
    );

    expect(screen.getByText('Competency progress will appear here.')).toBeInTheDocument();
    expect(screen.getByText(`Course: ${courseId}`)).toBeInTheDocument();
  });

  it('names the learner in a widget rendered by the slot on the staff route', () => {
    renderAtProgressRoute(
      <Slot id={progressTabCertificateStatusSidePanelSlotId} courseId={courseId} />,
      '/progress/42',
    );

    expect(screen.getByText('Learner: 42')).toBeInTheDocument();
  });
});
