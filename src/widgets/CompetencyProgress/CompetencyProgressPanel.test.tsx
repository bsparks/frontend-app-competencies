import MockAdapter from 'axios-mock-adapter';
import { getAuthenticatedHttpClient, getSiteConfig, initializeMockApp } from '@openedx/frontend-base';
import type { QueryClient } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';

import {
  gradeRule, makeCompetency, makeGroupChain, makeOutline, makeResponse,
} from '@src/tests/competencyFixtures';
import { collectUnexpectedConsoleErrors, stubResizeObserver } from '@src/tests/libraryTestNoise';
import renderWithProviders from '@src/tests/renderWithProviders';

import CompetencyProgressPanel from './CompetencyProgressPanel';

const courseId = 'course-v1:edX+DemoX+Demo_Course';
const usageKey = 'block-v1:edX+DemoX+Demo_Course+type@sequential+block@s1';
const placeholder = 'Competency progress will appear here.';

const criterion = (id: number, tagId: number) => ({
  id, group_id: tagId * 10 + 3, object_id: usageKey, rule_type: 'Grade', rule_payload: gradeRule('gte', 0.8),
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
  let unexpectedErrors: unknown[][];

  const renderPanel = (path = '/progress') => (
    renderWithProviders(<CompetencyProgressPanel courseId={courseId} />, path)
  );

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
    unexpectedErrors = collectUnexpectedConsoleErrors();
    stubResizeObserver();
  });

  afterEach(() => {
    axiosMock.restore();
    try {
      expect(unexpectedErrors).toEqual([]);
    } finally {
      jest.restoreAllMocks();
    }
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
    expect(screen.queryByText(placeholder)).not.toBeInTheDocument();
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

  it('renders the same on the staff route', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
    axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });

    renderPanel('/progress/42');

    expect(await screen.findByRole('heading', { level: 2, name: 'Workplace Skills' })).toBeInTheDocument();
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
    expect(screen.queryByText(placeholder)).not.toBeInTheDocument();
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
    expect(screen.queryByText(placeholder)).not.toBeInTheDocument();
  });

  it.each([404, 403])('renders nothing when the criteria request fails with %s', async (status) => {
    axiosMock.onGet(criteriaUrl).reply(status);

    const { container, queryClient } = renderPanel();

    await settle(queryClient);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText(placeholder)).not.toBeInTheDocument();
  });

  it('renders nothing when the outline request fails', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, exampleResponse);
    axiosMock.onGet(outlineUrl).reply(404);

    const { container, queryClient } = renderPanel();

    await waitFor(() => expect(requestsTo(outlineUrl)).toHaveLength(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText(placeholder)).not.toBeInTheDocument();
  });
});
