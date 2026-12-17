import MockAdapter from 'axios-mock-adapter';
import { getAuthenticatedHttpClient, getSiteConfig, initializeMockApp } from '@openedx/frontend-base';
import type { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';

import {
  ancestorId, bottomTierGroupId, gradeRule, makeCompetency, makeGroupChain, makeOutline, makeProgress, makeResponse, makeStatuses, tagStatus,
} from '@src/tests/competencyFixtures';
import {
  collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors, stubResizeObserver, stubResizeObserverWithWidth,
} from '@src/tests/libraryTestNoise';
import renderWithProviders from '@src/tests/renderWithProviders';

import CompetencyProgressPanel from './CompetencyProgressPanel';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const otherCourseId = 'course-v1:edX+DemoX+Other_Course';
const usageKey = 'block-v1:edX+DemoX+Demo_Course+type@sequential+block@s1';

const criterion = (id: number, tagId: number) => ({
  id, group_id: bottomTierGroupId(tagId), object_id: usageKey, rule_type: 'Grade', rule_payload: gradeRule('gte', 0.8),
});

// Communication is listed first so that its card comes first.
const exampleResponse = makeResponse({
  taxonomies: [{ id: 1, name: 'Workplace Skills' }],
  competencies: [
    makeCompetency(1, 1, ['Communication']),
    makeCompetency(2, 1, ['Critical Thinking', 'Analysis']),
    makeCompetency(3, 1, ['Critical Thinking', 'Inference']),
    makeCompetency(4, 1, ['Problem Solving', 'Problem Definition', 'Root Cause Analysis']),
  ],
  groups: makeGroupChain([1, 2, 3, 4]),
  criteria: [criterion(1, 1), criterion(2, 2), criterion(3, 3), criterion(4, 4)],
});

const twoTaxonomiesResponse = makeResponse({
  taxonomies: [{ id: 1, name: 'Workplace Skills' }, { id: 2, name: 'Accounting Standards' }],
  competencies: [
    makeCompetency(1, 1, ['Communication']),
    makeCompetency(2, 2, ['Ledgers']),
  ],
  groups: makeGroupChain([1, 2]),
  criteria: [criterion(1, 1), criterion(2, 2)],
});

const outline = makeOutline({ [usageKey]: 'Quiz A' });

const follows = (first: HTMLElement, second: HTMLElement) => first.compareDocumentPosition(second) === Node.DOCUMENT_POSITION_FOLLOWING;

describe('CompetencyProgressPanel', () => {
  let axiosMock: MockAdapter;
  let criteriaUrl: string;
  let outlineUrl: string;
  let statusesUrl: string;
  let progressUrl: string;
  let unexpectedErrors: unknown[][];
  let stopRecordingResizes: () => void;

  const renderPanel = (targetUserId?: string) => renderWithProviders(
    <CompetencyProgressPanel courseId={courseId} targetUserId={targetUserId} />,
  );

  // Records, for each window resize event, whether the first taxonomy heading was in the document at that moment.
  const recordResizes = () => {
    const resizes: { headingPresent: boolean }[] = [];
    const onResize = () => {
      resizes.push({ headingPresent: screen.queryByRole('heading', { level: 2, name: 'Workplace Skills' }) !== null });
    };
    window.addEventListener('resize', onResize);
    stopRecordingResizes = () => window.removeEventListener('resize', onResize);
    return resizes;
  };

  const requestsTo = (url: string) => axiosMock.history.get.filter(request => request.url === url);

  const settle = async (queryClient: QueryClient) => {
    await waitFor(() => expect(requestsTo(criteriaUrl)).toHaveLength(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  };

  beforeEach(() => {
    initializeMockApp();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    criteriaUrl = `${getSiteConfig().lmsBaseUrl}/api/cbe/v1/courses/${courseId}/criteria/`;
    outlineUrl = `${getSiteConfig().lmsBaseUrl}/api/learning_sequences/v1/course_outline/${courseId}`;
    statusesUrl = `${getSiteConfig().lmsBaseUrl}/api/cbe/v1/courses/${courseId}/competency-statuses/`;
    progressUrl = `${getSiteConfig().lmsBaseUrl}/api/course_home/v1/progress/${courseId}`;
    unexpectedErrors = collectUnexpectedConsoleErrors();
    stubResizeObserver();
    stopRecordingResizes = () => {};
  });

  afterEach(() => {
    stopRecordingResizes();
    axiosMock.restore();
    expectNoUnexpectedConsoleErrors(unexpectedErrors);
  });

  it('shows the taxonomy heading and then a card for each top-level competency with criteria', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
    axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });

    const { container } = renderPanel();

    const heading = await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' });
    expect(container.firstElementChild).toBe(heading);
    const cards = screen.getAllByRole('heading', { level: 3 });
    // Communication has criteria of its own, so its heading carries the screen reader label of the competency icon.
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent(/^CompetencyCommunication$/);
    expect(cards[1]).toHaveTextContent(/^Critical Thinking$/);
    expect(cards[2]).toHaveTextContent(/^Problem Definition$/);
    cards.forEach(card => expect(follows(heading, card)).toBe(true));
    expect(within(container).getByText('Problem Solving')).toBeInTheDocument();
  });

  it('shows each taxonomy heading before its own cards, in taxonomy name order', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, twoTaxonomiesResponse);
    axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });

    renderPanel();

    const accounting = await screen.findByRole('heading', { level: 2, name: 'Accounting Standards' });
    const workplace = screen.getByRole('heading', { level: 2, name: 'Workplace Skills' });
    const ledgers = screen.getByRole('heading', { level: 3, name: /Ledgers/ });
    const communication = screen.getByRole('heading', { level: 3, name: /Communication/ });
    expect(follows(accounting, ledgers)).toBe(true);
    expect(follows(ledgers, workplace)).toBe(true);
    expect(follows(workplace, communication)).toBe(true);
  });

  it('still shows the panel when the outline lists none of the criteria subsections', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, twoTaxonomiesResponse);
    axiosMock.onGet(outlineUrl).reply(200, {
      course_key: courseId,
      outline: makeOutline({ 'block-v1:edX+DemoX+Demo_Course+type@sequential+block@other': 'Other' }),
    });

    const { container } = renderPanel();

    expect(await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' })).toBeInTheDocument();
    expect(container).not.toBeEmptyDOMElement();
    expect(screen.getByRole('heading', { level: 3, name: 'Competency Communication' })).toBeInTheDocument();
    expect(screen.getAllByText('Complete all of the following at 80% or better')).toHaveLength(2);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    items.forEach(item => expect(item).toHaveTextContent('1 more subsection that isn\'t visible to you'));
    expect(screen.queryByText('Quiz A')).not.toBeInTheDocument();
  });

  it('renders nothing while the requests are pending', async () => {
    axiosMock.onGet(criteriaUrl).reply(() => new Promise(() => {}));

    const { container } = renderPanel();

    await waitFor(() => expect(requestsTo(criteriaUrl)).toHaveLength(1));
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing while only the outline is pending', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
    axiosMock.onGet(outlineUrl).reply(() => new Promise(() => {}));

    const { container } = renderPanel();

    await waitFor(() => expect(requestsTo(outlineUrl)).toHaveLength(1));
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing, and does not request the outline, for a course without criteria', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, makeResponse({}));

    const { container, queryClient } = renderPanel();

    await settle(queryClient);
    expect(requestsTo(outlineUrl)).toHaveLength(0);
    expect(container).toBeEmptyDOMElement();
  });

  it.each([404, 403])('renders nothing when the criteria request fails with %s', async (status) => {
    axiosMock.onGet(criteriaUrl).reply(status);

    const { container, queryClient } = renderPanel();

    await settle(queryClient);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing when the outline request fails', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
    axiosMock.onGet(outlineUrl).reply(404);

    const { container, queryClient } = renderPanel();

    await waitFor(() => expect(requestsTo(outlineUrl)).toHaveLength(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(container).toBeEmptyDOMElement();
  });

  it('dispatches a window resize after the cards appear, so overlays below them re-position', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
    axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });
    const resizes = recordResizes();

    renderPanel();

    await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' });
    expect(resizes.some(resize => resize.headingPresent)).toBe(true);
  });

  it('dispatches a window resize after the cards go away', async () => {
    const otherCriteriaUrl = `${getSiteConfig().lmsBaseUrl}/api/cbe/v1/courses/${otherCourseId}/criteria/`;
    axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
    axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });
    axiosMock.onGet(otherCriteriaUrl).reply(200, makeResponse({}));
    const resizes = recordResizes();
    const PanelWithCourseSwitch = () => {
      const [id, setId] = useState(courseId);
      return (
        <>
          <button type="button" onClick={() => setId(otherCourseId)}>Switch course</button>
          <CompetencyProgressPanel courseId={id} />
        </>
      );
    };

    renderWithProviders(<PanelWithCourseSwitch />);

    await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' });
    const resizesBeforeSwitch = resizes.length;
    fireEvent.click(screen.getByRole('button', { name: 'Switch course' }));
    await waitFor(() => expect(screen.queryByRole('heading', { level: 2, name: 'Workplace Skills' })).not.toBeInTheDocument());

    expect(resizes.slice(resizesBeforeSwitch).some(resize => !resize.headingPresent)).toBe(true);
  });

  describe('status ovals', () => {
    const progress = makeProgress([{ block_key: usageKey, percent_graded: 0.95 }]);

    // The criterion rows only; the heading and tag pills show their own statuses too.
    const availableRows = () => screen.queryAllByRole('listitem').filter(row => within(row).queryByText('Available') !== null);

    it('shows the cards and row titles without any oval while the statuses are unanswered', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
      axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });
      axiosMock.onGet(statusesUrl).reply(() => new Promise(() => {}));
      axiosMock.onGet(progressUrl).reply(200, progress);

      renderPanel();

      await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' });
      expect(screen.getAllByText('Quiz A')).toHaveLength(4);
      expect(screen.queryByText('Available')).not.toBeInTheDocument();
    });

    it('shows an oval on every named row once the statuses arrive', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
      axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });
      axiosMock.onGet(statusesUrl).reply(200, makeStatuses({ 1: 'Demonstrated' }));
      axiosMock.onGet(progressUrl).reply(200, progress);

      renderPanel();

      await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' });
      await waitFor(() => expect(availableRows()).toHaveLength(3));
      const rows = screen.getAllByRole('listitem');
      expect(rows).toHaveLength(4);
      expect(rows.filter(row => /Quiz A.*Demonstrated.*95%/.test(row.textContent ?? ''))).toHaveLength(1);
    });

    it('shows the cards and no oval text, and no alert, when the statuses request fails', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
      axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });
      axiosMock.onGet(statusesUrl).reply(404);
      axiosMock.onGet(progressUrl).reply(200, progress);

      const { queryClient } = renderPanel();

      await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' });
      await waitFor(() => expect(requestsTo(statusesUrl)).toHaveLength(1));
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(screen.getAllByText('Quiz A')).toHaveLength(4);
      ['Available', 'Demonstrated', 'Partially Attempted', 'Not Demonstrated'].forEach(
        text => expect(screen.queryByText(text)).not.toBeInTheDocument(),
      );
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('shows the heading tag status on the card heading once the statuses arrive', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
      axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });
      axiosMock.onGet(statusesUrl).reply(200, makeStatuses({}, [
        { tag_id: 1, status: 'Demonstrated', demonstrated_in_course: null },
      ]));
      axiosMock.onGet(progressUrl).reply(200, progress);

      renderPanel();

      const heading = await screen.findByRole('heading', { level: 3, name: /Communication/ });
      await waitFor(() => expect(heading).toHaveTextContent('Demonstrated'));
    });

    it('shows the card headings without a status when the statuses request fails', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
      axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });
      axiosMock.onGet(statusesUrl).reply(404);
      axiosMock.onGet(progressUrl).reply(200, progress);

      const { queryClient } = renderPanel();

      await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' });
      await waitFor(() => expect(requestsTo(statusesUrl)).toHaveLength(1));
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      screen.getAllByRole('heading', { level: 3 }).forEach(heading => expect(heading.querySelector('.badge')).toBeNull());
    });

    it('requests the statuses of the learner named by targetUserId', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
      axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });
      axiosMock.onGet(`${statusesUrl}?learner_id=42`).reply(200, makeStatuses({ 1: 'Demonstrated' }));
      axiosMock.onGet(`${progressUrl}/42`).reply(200, progress);

      renderPanel('42');

      await waitFor(() => expect(availableRows()).toHaveLength(3));
      expect(requestsTo(`${statusesUrl}?learner_id=42`)).toHaveLength(1);
    });

    it('makes no statuses or progress request for a course without criteria', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, makeResponse({}));

      const { container, queryClient } = renderPanel();

      await settle(queryClient);
      expect(container).toBeEmptyDOMElement();
      expect(requestsTo(statusesUrl)).toHaveLength(0);
      expect(requestsTo(progressUrl)).toHaveLength(0);
    });
  });

  describe('sunburst', () => {
    const progress = makeProgress([{ block_key: usageKey, percent_graded: 0.95 }]);
    const firstHeading = () => screen.getAllByRole('heading', { level: 2 })[0];

    beforeEach(() => {
      stubResizeObserverWithWidth(600);
      axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });
    });

    it('shows the cards without a sunburst while the statuses are pending', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
      axiosMock.onGet(statusesUrl).reply(() => new Promise(() => {}));
      axiosMock.onGet(progressUrl).reply(200, progress);

      renderPanel();

      await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' });
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('adds the sunburst above the first taxonomy heading once the statuses load', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
      axiosMock.onGet(statusesUrl).reply(200, makeStatuses({ 1: 'Demonstrated' }));
      axiosMock.onGet(progressUrl).reply(200, progress);

      const { container } = renderPanel();

      const chart = await screen.findByRole('img');
      expect(follows(chart, firstHeading())).toBe(true);
      expect(follows(container.querySelector('.competency-sunburst-legend') as HTMLElement, firstHeading())).toBe(true);
    });

    it.each([
      ['statuses'],
      ['progress'],
    ])('shows no sunburst when the %s request fails', async failing => {
      const failingUrl = failing === 'statuses' ? statusesUrl : progressUrl;
      axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
      axiosMock.onGet(statusesUrl).reply(failingUrl === statusesUrl ? 404 : 200, makeStatuses({ 1: 'Demonstrated' }));
      axiosMock.onGet(progressUrl).reply(failingUrl === progressUrl ? 404 : 200, progress);

      const { queryClient } = renderPanel();

      await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' });
      await waitFor(() => expect(requestsTo(failingUrl)).toHaveLength(1));
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3);
    });

    it('shows two named sunbursts and one legend for two taxonomies', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, twoTaxonomiesResponse);
      axiosMock.onGet(statusesUrl).reply(200, makeStatuses({}));
      axiosMock.onGet(progressUrl).reply(200, progress);

      const { container } = renderPanel();

      const charts = await screen.findAllByRole('img');
      expect(charts).toHaveLength(2);
      expect(charts[0]).toHaveAccessibleName(/in Accounting Standards\./);
      expect(charts[1]).toHaveAccessibleName(/in Workplace Skills\./);
      expect(container.querySelectorAll('.competency-sunburst-legend')).toHaveLength(1);
      charts.forEach(chart => expect(follows(chart, firstHeading())).toBe(true));
    });

    const segment = (container: HTMLElement, id: string) => container.querySelector(`path[data-segment-id="${id}"]`);

    it('draws a competency whose score is hidden from the learner, and its ancestor, as Available', async () => {
      const maskedKey = 'block-v1:edX+DemoX+Demo_Course+type@sequential+block@masked';
      const analysis = { ...criterion(2, 2), object_id: maskedKey };
      const criticalThinking = ancestorId('Critical Thinking');
      axiosMock.onGet(criteriaUrl).reply(200, makeResponse({
        taxonomies: [{ id: 1, name: 'Workplace Skills' }],
        competencies: [
          makeCompetency(2, 1, ['Critical Thinking', 'Analysis']),
          makeCompetency(3, 1, ['Critical Thinking', 'Inference']),
        ],
        groups: makeGroupChain([2, 3]),
        criteria: [analysis, criterion(3, 3)],
      }));
      axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline: makeOutline({ [usageKey]: 'Quiz A', [maskedKey]: 'Quiz B' }) });
      axiosMock.onGet(statusesUrl).reply(200, makeStatuses({ 2: 'Demonstrated', 3: 'Demonstrated' }, [
        tagStatus(2, 'Demonstrated'), tagStatus(3, 'Demonstrated'), tagStatus(criticalThinking, 'Demonstrated'),
      ]));
      axiosMock.onGet(progressUrl).reply(200, makeProgress([
        { block_key: usageKey, percent_graded: 0.95 }, { block_key: maskedKey, percent_graded: 0.95, show_grades: false },
      ]));

      const { container } = renderPanel();

      await screen.findByRole('img');
      expect(segment(container, 'tag-2')).toHaveAttribute('data-status', 'Available');
      expect(segment(container, `tag-${criticalThinking}`)).toHaveAttribute('data-status', 'Available');
      expect(segment(container, 'tag-3')).toHaveAttribute('data-status', 'Demonstrated');
    });

    it('draws a hidden subsection as Available although a status is recorded for it', async () => {
      axiosMock.onGet(criteriaUrl).reply(200, makeResponse({
        taxonomies: [{ id: 1, name: 'Workplace Skills' }],
        competencies: [makeCompetency(1, 1, ['Communication'])],
        groups: makeGroupChain([1]),
        criteria: [{ ...criterion(1, 1), object_id: 'block-v1:edX+DemoX+Demo_Course+type@sequential+block@hidden' }],
      }));
      axiosMock.onGet(statusesUrl).reply(200, makeStatuses({ 1: 'Demonstrated' }));
      axiosMock.onGet(progressUrl).reply(200, progress);

      const { container } = renderPanel();

      await screen.findByRole('img');
      expect(screen.getByText('1 more subsection that isn\'t visible to you')).toBeInTheDocument();
      expect(segment(container, 'criterion-1')).toHaveAttribute('data-status', 'Available');
    });

    it('dispatches a window resize when the sunburst changes the height of its container', async () => {
      let reportSize!: (size: { width: number; height: number }) => void;
      global.ResizeObserver = jest.fn().mockImplementation((callback: ResizeObserverCallback) => ({
        // The cards' text truncation observes too, so only the charts' container is driven.
        observe: jest.fn((element: Element) => {
          const report = (size: { width: number; height: number }) => (
            callback([{ contentRect: size } as ResizeObserverEntry], {} as ResizeObserver)
          );
          if (element.classList.contains('competency-sunbursts')) {
            reportSize = report;
          }
          report({ width: 600, height: 0 });
        }),
        unobserve: jest.fn(),
        disconnect: jest.fn(),
      }));
      axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
      axiosMock.onGet(statusesUrl).reply(200, makeStatuses({ 1: 'Demonstrated' }));
      axiosMock.onGet(progressUrl).reply(200, progress);
      const resizesWithChart: boolean[] = [];
      const onResize = () => resizesWithChart.push(screen.queryByRole('img') !== null);
      window.addEventListener('resize', onResize);
      stopRecordingResizes = () => window.removeEventListener('resize', onResize);

      renderPanel();

      await screen.findByRole('img');
      act(() => reportSize({ width: 600, height: 640 }));
      expect(resizesWithChart).toContain(true);
    });
  });
});
