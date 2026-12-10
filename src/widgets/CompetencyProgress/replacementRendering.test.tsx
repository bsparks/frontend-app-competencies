import { useState } from 'react';
import MockAdapter from 'axios-mock-adapter';
import {
  addAppConfigs, App, getAuthenticatedHttpClient, getSiteConfig, initializeMockApp, mergeSiteConfig, Slot,
  WidgetOperationTypes,
} from '@openedx/frontend-base';
import { onlineManager, QueryClient } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react';

import {
  placementAbove, placementReplacement, progressPanelPlacementConfigKey, progressTabCourseCompletionSlotId,
  progressTabCourseGradeSlotId,
} from '@src/constants';
import {
  bottomTierGroupId, gradeRule, makeCompetency, makeGroupChain, makeOutline, makeProgress, makeResponse, makeStatuses,
} from '@src/tests/competencyFixtures';
import { competenciesApp } from '@src/index';
import {
  collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors, stubResizeObserver,
} from '@src/tests/libraryTestNoise';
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

const slotIds = [progressTabCourseCompletionSlotId, progressTabCourseGradeSlotId];

// Neither element contains the other, so "second follows first" is exactly
// DOCUMENT_POSITION_FOLLOWING, with no other bit set.
const expectBefore = (first: HTMLElement, second: HTMLElement) => {
  expect(first.compareDocumentPosition(second)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
};

// mergeSiteConfig does not register app configs; addAppConfigs does.  Registered
// configs outlive a test, so every test sets one.
const configure = (placement: string, otherApp?: App) => {
  mergeSiteConfig({
    apps: [
      { ...competenciesApp, config: { [progressPanelPlacementConfigKey]: placement } },
      ...(otherApp ? [otherApp] : []),
    ],
  });
  addAppConfigs();
};

const makeOtherApp = (slotId: string): App => ({
  appId: 'org.openedx.frontend.app.other',
  slots: [{
    slotId, id: 'other', op: WidgetOperationTypes.APPEND, element: <div data-testid="other" />,
  }],
});

describe('CompetencyProgress placement rendered through the Progress tab slots', () => {
  let axiosMock: MockAdapter;
  let criteriaUrl: string;
  let outlineUrl: string;
  let loggingService: { logError: jest.Mock };
  let unexpectedErrors: unknown[][];

  const requestsTo = (url: string) => axiosMock.history.get.filter(request => request.url === url);

  const replyWithOutline = () => axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });

  // The criteria reply stays pending until the test calls the returned function.
  const holdCriteriaReply = (status: number, body: unknown) => {
    let release = () => {};
    axiosMock.onGet(criteriaUrl).reply(() => new Promise(resolve => {
      release = () => resolve([status, body]);
    }));
    return () => release();
  };

  // Requests that fail retry at once, so a failure settles without waiting out the backoff.
  const makeFastRetryClient = () => new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });

  const renderSlot = (slotId: string, queryClient?: QueryClient) => renderWithProviders(
    <Slot id={slotId} courseId={courseId} enableProgressGraph>
      <div data-testid="default-content" />
    </Slot>,
    queryClient,
  );

  const panelHeading = () => screen.findByRole('heading', { level: 2, name: 'Workplace Skills' });

  beforeEach(() => {
    ({ loggingService } = initializeMockApp() as unknown as { loggingService: { logError: jest.Mock } });
    configure(placementReplacement);
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    criteriaUrl = `${getSiteConfig().lmsBaseUrl}/api/cbe/v1/courses/${courseId}/criteria/`;
    outlineUrl = `${getSiteConfig().lmsBaseUrl}/api/learning_sequences/v1/course_outline/${courseId}`;
    unexpectedErrors = collectUnexpectedConsoleErrors();
    stubResizeObserver();
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    axiosMock.restore();
    expectNoUnexpectedConsoleErrors(unexpectedErrors);
  });

  describe.each(slotIds)('in the slot %s', (slotId) => {
    const isCompletionSlot = slotId === progressTabCourseCompletionSlotId;

    // Once the criteria are in, the completion slot's panel goes on to load the outline and show its
    // heading; the grade slot has no panel, so its requests are done when the criteria are.
    const waitUntilSettled = async (queryClient: QueryClient) => {
      if (isCompletionSlot) {
        await panelHeading();
      }
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    };

    it('never shows the stock card in a course with criteria', async () => {
      const releaseCriteria = holdCriteriaReply(200, criteriaResponse);
      replyWithOutline();

      const { queryClient } = renderSlot(slotId);

      await waitFor(() => expect(requestsTo(criteriaUrl)).toHaveLength(1));
      expect(screen.queryByTestId('default-content')).not.toBeInTheDocument();

      releaseCriteria();
      await waitUntilSettled(queryClient);
      expect(screen.queryByTestId('default-content')).not.toBeInTheDocument();
    });

    it('shows the stock card in a course without criteria', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, makeResponse({}));

      renderSlot(slotId);

      expect(await screen.findByTestId('default-content')).toBeInTheDocument();
    });

    it.each([404, 403, 500, 'networkError'])('shows the stock card when the criteria request fails: %s', async (failure) => {
      if (failure === 'networkError') {
        axiosMock.onGet(criteriaUrl).networkError();
      } else {
        axiosMock.onGet(criteriaUrl).reply(failure as number);
      }

      renderSlot(slotId, makeFastRetryClient());

      expect(await screen.findByTestId('default-content')).toBeInTheDocument();
    });

    it('keeps the stock card while a failed request is refetched on reconnect', async () => {
      axiosMock.onGet(criteriaUrl).reply(404);
      renderSlot(slotId);
      expect(await screen.findByTestId('default-content')).toBeInTheDocument();

      const releaseCriteria = holdCriteriaReply(200, makeResponse({}));
      act(() => {
        onlineManager.setOnline(false);
        onlineManager.setOnline(true);
      });
      await waitFor(() => expect(requestsTo(criteriaUrl)).toHaveLength(2));
      // The query client hands its updates to React on a timer, so wait a tick for them.
      await act(() => new Promise(resolve => setTimeout(resolve, 10)));

      expect(requestsTo(criteriaUrl)).toHaveLength(2);
      expect(screen.getByTestId('default-content')).toBeInTheDocument();

      releaseCriteria();
      await act(async () => {});
    });

    it('keeps the stock card while a failed request is refetched by an invalidation', async () => {
      axiosMock.onGet(criteriaUrl).reply(404);
      const { queryClient } = renderSlot(slotId);
      expect(await screen.findByTestId('default-content')).toBeInTheDocument();

      const releaseCriteria = holdCriteriaReply(404, {});
      act(() => {
        queryClient.invalidateQueries();
      });
      // The query client hands updates to React on a timer, so wait a tick for them.
      await act(() => new Promise(resolve => setTimeout(resolve, 10)));

      expect(requestsTo(criteriaUrl)).toHaveLength(2);
      expect(screen.getByTestId('default-content')).toBeInTheDocument();

      releaseCriteria();
      await act(() => new Promise(resolve => setTimeout(resolve, 10)));
    });

    it('shows the stock card when the criteria response has no criteria array', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, {});

      renderSlot(slotId);

      expect(await screen.findByTestId('default-content')).toBeInTheDocument();
      // The layout throws on the malformed data, and so does the panel in the completion slot.
      expect(loggingService.logError).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Cannot read properties of undefined (reading 'length')" }),
        expect.anything(),
      );
      expect(unexpectedErrors.length).toBeGreaterThan(0);
      unexpectedErrors.length = 0;
    });

    it('recovers in another course after the layout crashed in the first', async () => {
      const otherCourseId = 'course-v1:edX+DemoX+Other_Course';
      const otherCriteriaUrl = criteriaUrl.replace(courseId, otherCourseId);
      axiosMock.onGet(criteriaUrl).reply(200, {});
      axiosMock.onGet(otherCriteriaUrl).reply(200, criteriaResponse);
      axiosMock.onGet(outlineUrl.replace(courseId, otherCourseId))
        .reply(200, { course_key: otherCourseId, outline });
      let showOtherCourse = () => {};
      const SwitchableSlot = () => {
        const [currentCourseId, setCurrentCourseId] = useState(courseId);
        showOtherCourse = () => setCurrentCourseId(otherCourseId);
        return (
          <Slot id={slotId} courseId={currentCourseId} enableProgressGraph>
            <div data-testid="default-content" />
          </Slot>
        );
      };

      const { queryClient } = renderWithProviders(<SwitchableSlot />);

      expect(await screen.findByTestId('default-content')).toBeInTheDocument();
      expect(unexpectedErrors.length).toBeGreaterThan(0);
      unexpectedErrors.length = 0;

      act(() => showOtherCourse());
      await waitFor(() => expect(requestsTo(otherCriteriaUrl)).toHaveLength(1));
      await waitUntilSettled(queryClient);

      expect(screen.queryByTestId('default-content')).not.toBeInTheDocument();
    });

    describe.each(['loading', 'present', 'absent'])('while the criteria are %s', (criteriaState) => {
      it('keeps another app\'s widget', async () => {
        configure(placementReplacement, makeOtherApp(slotId));
        replyWithOutline();
        let release = () => {};
        if (criteriaState === 'loading') {
          release = holdCriteriaReply(200, criteriaResponse);
        } else {
          axiosMock.onGet(criteriaUrl).reply(200, criteriaState === 'present' ? criteriaResponse : makeResponse({}));
        }

        const { queryClient } = renderSlot(slotId);

        expect(screen.getByTestId('other')).toBeInTheDocument();
        if (criteriaState === 'absent') {
          await screen.findByTestId('default-content');
        } else {
          await waitFor(() => expect(requestsTo(criteriaUrl)).toHaveLength(1));
        }
        expect(screen.getByTestId('other')).toBeInTheDocument();

        release();
        if (criteriaState !== 'absent') {
          await waitUntilSettled(queryClient);
        }
        expect(screen.getByTestId('other')).toBeInTheDocument();
      });
    });

    it('decides the same way when staff view a learner', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, criteriaResponse);
      replyWithOutline();

      const { queryClient } = renderWithProviders(
        <Slot id={slotId} courseId={courseId} targetUserId="42" enableProgressGraph>
          <div data-testid="default-content" />
        </Slot>,
      );

      await waitUntilSettled(queryClient);
      expect(screen.queryByTestId('default-content')).not.toBeInTheDocument();
    });

    it('keeps the stock card below the panel when the placement is above', async () => {
      configure(placementAbove);
      const releaseCriteria = holdCriteriaReply(200, criteriaResponse);
      replyWithOutline();

      const { queryClient } = renderSlot(slotId);

      expect(screen.getByTestId('default-content')).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 2, name: 'Workplace Skills' })).not.toBeInTheDocument();

      releaseCriteria();
      await waitUntilSettled(queryClient);
      expect(screen.getByTestId('default-content')).toBeInTheDocument();
      if (isCompletionSlot) {
        expectBefore(await panelHeading(), screen.getByTestId('default-content'));
      }
    });

    it('keeps the stock card below the panel when the placement is above and the criteria request fails', async () => {
      configure(placementAbove);
      axiosMock.onGet(criteriaUrl).reply(404);

      const { queryClient } = renderSlot(slotId);

      expect(screen.getByTestId('default-content')).toBeInTheDocument();
      // Only the completion slot has a panel that requests the criteria when the placement is above.
      if (isCompletionSlot) {
        await waitFor(() => expect(requestsTo(criteriaUrl)).toHaveLength(1));
      }
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      await act(async () => {});
      expect(screen.getByTestId('default-content')).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    });
  });

  describe('in the completion slot', () => {
    it('renders nothing and no error page when the progress graph is off in a course without criteria', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, makeResponse({}));

      const { container, queryClient } = renderWithProviders(
        <Slot id={progressTabCourseCompletionSlotId} courseId={courseId} enableProgressGraph={false}>
          {false}
        </Slot>,
      );

      await waitFor(() => expect(requestsTo(criteriaUrl)).toHaveLength(1));
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      await act(async () => {});
      expect(container.firstElementChild).toBeNull();
      expect(screen.queryByTestId('error-page')).not.toBeInTheDocument();
    });

    it('shows the panel and no stock card', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, criteriaResponse);
      replyWithOutline();

      renderSlot(progressTabCourseCompletionSlotId);

      expect(await panelHeading()).toBeInTheDocument();
      expect(screen.queryByTestId('default-content')).not.toBeInTheDocument();
    });

    it('keeps the stock card hidden when the outline request fails', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, criteriaResponse);
      axiosMock.onGet(outlineUrl).reply(500);
      axiosMock.onGet(`${getSiteConfig().lmsBaseUrl}/api/cbe/v1/courses/${courseId}/competency-statuses/`)
        .reply(200, makeStatuses({}));
      axiosMock.onGet(`${getSiteConfig().lmsBaseUrl}/api/course_home/v1/progress/${courseId}`)
        .reply(200, makeProgress([]));

      const { queryClient } = renderSlot(progressTabCourseCompletionSlotId, makeFastRetryClient());

      await waitFor(() => expect(loggingService.logError).toHaveBeenCalled());
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(screen.queryByTestId('default-content')).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    });

    it('renders only the panel when the progress graph is off', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, criteriaResponse);
      replyWithOutline();

      const { container } = renderWithProviders(
        <Slot id={progressTabCourseCompletionSlotId} courseId={courseId} enableProgressGraph={false}>
          {false}
        </Slot>,
      );

      expect(await panelHeading()).toBeInTheDocument();
      expect(container.firstElementChild).toBe(screen.getByRole('heading', { level: 2 }));
    });
  });
});
