import { initializeMockApp, mergeSiteConfig, Slot } from '@openedx/frontend-base';
import { render, screen } from '@testing-library/react';

import { progressTabCertificateStatusSidePanelSlotId, progressTabCourseCompletionSlotId } from '@src/constants';
import { competenciesApp } from '@src/index';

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
    render(
      <Slot id={progressTabCourseCompletionSlotId} courseId={courseId} enableProgressGraph>
        <div data-testid="default-content" />
      </Slot>,
    );

    const defaultContent = screen.getByTestId('default-content');
    expectBefore(screen.getByText('Competency progress will appear here.'), defaultContent);
    expectBefore(screen.getByText(`Course: ${courseId}`), defaultContent);
  });

  it('puts the summary before the default content of the side panel slot', () => {
    render(
      <Slot id={progressTabCertificateStatusSidePanelSlotId} courseId={courseId}>
        <div data-testid="default-content" />
      </Slot>,
    );

    const defaultContent = screen.getByTestId('default-content');
    expectBefore(screen.getByText('A competency summary will appear here.'), defaultContent);
    expectBefore(screen.getByText(`Course: ${courseId}`), defaultContent);
  });

  it('renders the panel when the progress graph is off and the slot has no default content', () => {
    render(
      <Slot id={progressTabCourseCompletionSlotId} courseId={courseId} enableProgressGraph={false} />,
    );

    expect(screen.getByText('Competency progress will appear here.')).toBeInTheDocument();
    expect(screen.getByText(`Course: ${courseId}`)).toBeInTheDocument();
  });

  it('names the learner in a widget rendered by the slot when the slot passes a learner', () => {
    render(
      <Slot id={progressTabCertificateStatusSidePanelSlotId} courseId={courseId} targetUserId="42" />,
    );

    expect(screen.getByText('Learner: 42')).toBeInTheDocument();
  });
});
