import MockAdapter from 'axios-mock-adapter';
import {
  getAuthenticatedHttpClient, getSiteConfig, initializeMockApp, mergeSiteConfig, Slot,
} from '@openedx/frontend-base';
import { screen, waitFor } from '@testing-library/react';

import { progressTabCertificateStatusSidePanelSlotId, progressTabCourseCompletionSlotId } from '@src/constants';
import {
  bottomTierGroupId, gradeRule, makeCompetency, makeGroupChain, makeOutline, makeResponse,
} from '@src/tests/competencyFixtures';
import { competenciesApp } from '@src/index';
import {
  collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors, stubResizeObserver,
} from '@src/tests/libraryTestNoise';
import renderAtProgressRoute from '@src/tests/renderAtProgressRoute';
import renderWithProviders from '@src/tests/renderWithProviders';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const usageKey = 'block-v1:edX+DemoX+Demo_Course+type@sequential+block@s1';

const criteriaResponse = makeResponse({
  taxonomies: [{ id: 1, name: 'Workplace Skills' }],
  competencies: [makeCompetency(1, 1, ['Communication'])],
  groups: makeGroupChain([1]),
  criteria: [{
    id: 1, group_id: bottomTierGroupId(1), object_id: usageKey, rule_type: 'Grade', rule_payload: gradeRule('gte', 0.8),
  }],
});
const outline = makeOutline({ [usageKey]: 'Quiz A' });

// Neither element contains the other, so "second follows first" is exactly
// DOCUMENT_POSITION_FOLLOWING, with no other bit set.
const expectBefore = (first: HTMLElement, second: HTMLElement) => {
  expect(first.compareDocumentPosition(second)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
};

describe('CompetencyProgress widgets rendered through their slots', () => {
  let axiosMock: MockAdapter;
  let criteriaUrl: string;
  let outlineUrl: string;
  let unexpectedErrors: unknown[][];

  const requestsTo = (url: string) => axiosMock.history.get.filter(request => request.url === url);

  beforeEach(() => {
    initializeMockApp();
    mergeSiteConfig({ apps: [competenciesApp] });
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    criteriaUrl = `${getSiteConfig().lmsBaseUrl}/api/cbe/v1/courses/${courseId}/criteria/`;
    outlineUrl = `${getSiteConfig().lmsBaseUrl}/api/learning_sequences/v1/course_outline/${courseId}`;
    unexpectedErrors = collectUnexpectedConsoleErrors();
    stubResizeObserver();
  });

  afterEach(() => {
    axiosMock.restore();
    expectNoUnexpectedConsoleErrors(unexpectedErrors);
  });

  it('puts the panel before the default content of the main column slot', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaResponse);
    axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });

    renderWithProviders(
      <Slot id={progressTabCourseCompletionSlotId} courseId={courseId} enableProgressGraph>
        <div data-testid="default-content" />
      </Slot>,
      '/progress',
    );

    const heading = await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' });
    expectBefore(heading, screen.getByTestId('default-content'));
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

  it('renders the panel when the progress graph is off and the slot has no default content', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaResponse);
    axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });

    renderWithProviders(
      <Slot id={progressTabCourseCompletionSlotId} courseId={courseId} enableProgressGraph={false} />,
      '/progress',
    );

    expect(await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' })).toBeInTheDocument();
  });

  it('renders only the default content of the main column slot for a course without criteria', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, makeResponse({}));

    const { container, queryClient } = renderWithProviders(
      <Slot id={progressTabCourseCompletionSlotId} courseId={courseId} enableProgressGraph>
        <div data-testid="default-content" />
      </Slot>,
      '/progress',
    );

    await waitFor(() => expect(requestsTo(criteriaUrl)).toHaveLength(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(requestsTo(outlineUrl)).toHaveLength(0);
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild).toBe(screen.getByTestId('default-content'));
  });

  it('renders only the default content of the main column slot when the criteria request fails', async () => {
    axiosMock.onGet(criteriaUrl).reply(404);

    const { container, queryClient } = renderWithProviders(
      <Slot id={progressTabCourseCompletionSlotId} courseId={courseId} enableProgressGraph>
        <div data-testid="default-content" />
      </Slot>,
      '/progress',
    );

    await waitFor(() => expect(requestsTo(criteriaUrl)).toHaveLength(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(requestsTo(outlineUrl)).toHaveLength(0);
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild).toBe(screen.getByTestId('default-content'));
  });

  it('names the learner in a widget rendered by the slot on the staff route', () => {
    renderAtProgressRoute(
      <Slot id={progressTabCertificateStatusSidePanelSlotId} courseId={courseId} />,
      '/progress/42',
    );

    expect(screen.getByText('Learner: 42')).toBeInTheDocument();
  });
});
