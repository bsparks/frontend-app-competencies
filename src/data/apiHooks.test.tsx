import type { ReactNode } from 'react';
import MockAdapter from 'axios-mock-adapter';
import { getAuthenticatedHttpClient, getSiteConfig, initializeMockApp } from '@openedx/frontend-base';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { appId } from '@src/constants';
import type { RawCompetency } from '@src/data/types';

import {
  useCompetencyCards, useCompetencyCriteriaState, useCompetencyStatuses, useCourseCompetencyCriteria,
} from './apiHooks';
import {
  bottomTierGroupId, gradeRule, makeCompetency, makeGroupChain, makeOutline, makeProgress, makeResponse, makeStatuses,
  tagStatus,
} from '@src/tests/competencyFixtures';

describe('competency card hooks', () => {
  const courseId = 'course-v1:Org1+Python100+Fall2026';
  const usageKey = 'block-v1:Org1+Python100+Fall2026+type@sequential+block@s1';
  let axiosMock: MockAdapter;
  let loggingService: { logError: jest.Mock };
  let queryClient: QueryClient;
  let criteriaUrl: string;
  let outlineUrl: string;

  const criteriaBody = makeResponse({
    taxonomies: [{ id: 1, name: 'Python' }],
    competencies: [makeCompetency(1, 1, ['Root Cause Analysis'])],
    groups: makeGroupChain([1]),
    criteria: [{
      id: 1, group_id: bottomTierGroupId(1), object_id: usageKey, rule_type: 'Grade', rule_payload: gradeRule('gte', 0.75),
    }],
  });
  const outline = makeOutline({ [usageKey]: 'Quiz A' });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    ({ loggingService } = initializeMockApp() as unknown as { loggingService: { logError: jest.Mock } });
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    queryClient = new QueryClient();
    criteriaUrl = `${getSiteConfig().lmsBaseUrl}/api/cbe/v1/courses/${courseId}/criteria/`;
    outlineUrl = `${getSiteConfig().lmsBaseUrl}/api/learning_sequences/v1/course_outline/${courseId}`;
  });

  afterEach(() => {
    axiosMock.restore();
    queryClient.clear();
  });

  const requestsTo = (url: string) => axiosMock.history.get.filter(request => request.url === url);

  it('does not request the outline when the course has no criteria', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, makeResponse({}));

    const { result } = renderHook(() => useCompetencyCards(courseId), { wrapper });

    await waitFor(() => expect(requestsTo(criteriaUrl)).toHaveLength(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(requestsTo(outlineUrl)).toHaveLength(0);
    expect(result.current).toEqual({ sections: [], isReady: false });
  });

  it('is ready with the transformed cards once both requests succeed', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);
    axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });

    const { result } = renderHook(() => useCompetencyCards(courseId), { wrapper });

    await waitFor(() => expect(result.current.isReady).toBe(true));
    expect(result.current.sections).toHaveLength(1);
    expect(result.current.sections[0].name).toBe('Python');
    expect(result.current.sections[0].cards.map(card => card.heading.name)).toEqual(['Root Cause Analysis']);
    expect(loggingService.logError).not.toHaveBeenCalled();
  });

  it('is not ready, with no sections, when the response yields no card', async () => {
    const withNames = makeResponse({
      taxonomies: [{ id: 1, name: 'Python' }],
      competencies: [{
        ...makeCompetency(1, 1, ['Root Cause Analysis']),
        lineage: ['Root Cause Analysis'],
      } as unknown as RawCompetency],
      groups: makeGroupChain([1]),
      criteria: criteriaBody.criteria,
    });
    axiosMock.onGet(criteriaUrl).reply(200, withNames);
    axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });

    const { result } = renderHook(() => useCompetencyCards(courseId), { wrapper });

    await waitFor(() => expect(requestsTo(outlineUrl)).toHaveLength(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(result.current).toEqual({ sections: [], isReady: false });
  });

  it('loads the cards of the new course when the course changes', async () => {
    const otherCourseId = 'course-v1:Org1+Java200+Fall2026';
    const otherCriteriaUrl = criteriaUrl.replace(courseId, otherCourseId);
    const otherOutlineUrl = outlineUrl.replace(courseId, otherCourseId);
    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);
    axiosMock.onGet(outlineUrl).reply(200, { course_key: courseId, outline });
    axiosMock.onGet(otherCriteriaUrl).reply(200, { ...criteriaBody, taxonomies: [{ id: 1, name: 'Java' }] });
    axiosMock.onGet(otherOutlineUrl).reply(200, { course_key: otherCourseId, outline });

    const { result, rerender } = renderHook(({ id }) => useCompetencyCards(id), {
      wrapper,
      initialProps: { id: courseId },
    });

    await waitFor(() => expect(result.current.isReady).toBe(true));
    expect(result.current.sections.map(section => section.name)).toEqual(['Python']);
    rerender({ id: otherCourseId });
    await waitFor(() => expect(result.current.sections.map(section => section.name)).toEqual(['Java']));
    expect(requestsTo(otherOutlineUrl)).toHaveLength(1);
  });

  it('retries a 500 on the criteria request once and logs once', async () => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
    axiosMock.onGet(criteriaUrl).reply(500);

    const { result } = renderHook(() => useCompetencyCards(courseId), { wrapper });

    await waitFor(() => expect(loggingService.logError).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(result.current).toEqual({ sections: [], isReady: false });
    expect(requestsTo(criteriaUrl)).toHaveLength(2);
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
  });

  it('is not ready, with no sections, while the criteria are pending', () => {
    axiosMock.onGet(criteriaUrl).reply(() => new Promise(() => {}));

    const { result } = renderHook(() => useCompetencyCards(courseId), { wrapper });

    expect(result.current).toEqual({ sections: [], isReady: false });
  });

  it.each([404, 403])('logs a %s on the criteria request once and does not retry it', async (status) => {
    axiosMock.onGet(criteriaUrl).reply(status);

    const { result } = renderHook(() => useCompetencyCards(courseId), { wrapper });

    await waitFor(() => expect(loggingService.logError).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(result.current).toEqual({ sections: [], isReady: false });
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
    expect(requestsTo(criteriaUrl)).toHaveLength(1);
  });

  it('logs a failed outline request once and is not ready', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);
    axiosMock.onGet(outlineUrl).reply(404);

    const { result } = renderHook(() => useCompetencyCards(courseId), { wrapper });

    await waitFor(() => expect(loggingService.logError).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(result.current).toEqual({ sections: [], isReady: false });
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
    expect(requestsTo(outlineUrl)).toHaveLength(1);
  });

  it('logs once when two components use the hook under one client', async () => {
    axiosMock.onGet(criteriaUrl).reply(404);

    renderHook(() => useCompetencyCards(courseId), { wrapper });
    renderHook(() => useCompetencyCards(courseId), { wrapper });

    await waitFor(() => expect(loggingService.logError).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
  });

  it('does not log a failing query whose key does not start with the app ID', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, makeResponse({}));
    renderHook(() => useCourseCompetencyCriteria(courseId), { wrapper });
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    await queryClient.fetchQuery({
      queryKey: ['shell', 'failing'],
      queryFn: () => Promise.reject(new Error('boom')),
    }).catch(() => {});

    expect(loggingService.logError).not.toHaveBeenCalled();
  });

  it('logs a failing query whose key starts with the app ID', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, makeResponse({}));
    renderHook(() => useCourseCompetencyCriteria(courseId), { wrapper });
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    const error = new Error('boom');

    await queryClient.fetchQuery({
      queryKey: [appId, 'other'],
      queryFn: () => Promise.reject(error),
    }).catch(() => {});

    expect(loggingService.logError).toHaveBeenCalledWith(error, undefined);
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
  });
});

describe('useCompetencyCriteriaState', () => {
  const courseId = 'course-v1:Org1+Python100+Fall2026';
  const usageKey = 'block-v1:Org1+Python100+Fall2026+type@sequential+block@s1';
  let axiosMock: MockAdapter;
  let queryClient: QueryClient;
  let criteriaUrl: string;

  const criteriaBody = makeResponse({
    taxonomies: [{ id: 1, name: 'Python' }],
    competencies: [makeCompetency(1, 1, ['Root Cause Analysis'])],
    groups: makeGroupChain([1]),
    criteria: [{
      id: 1, group_id: bottomTierGroupId(1), object_id: usageKey, rule_type: 'Grade', rule_payload: gradeRule('gte', 0.75),
    }],
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    initializeMockApp();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    queryClient = new QueryClient();
    criteriaUrl = `${getSiteConfig().lmsBaseUrl}/api/cbe/v1/courses/${courseId}/criteria/`;
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    axiosMock.restore();
    queryClient.clear();
  });

  const requestsTo = (url: string) => axiosMock.history.get.filter(request => request.url === url);

  it('is loading until the criteria request answers', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);

    const { result } = renderHook(() => useCompetencyCriteriaState(courseId), { wrapper });

    expect(result.current).toBe('loading');
    await waitFor(() => expect(result.current).toBe('present'));
  });

  it('is absent when the response has none', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, makeResponse({}));

    const { result } = renderHook(() => useCompetencyCriteriaState(courseId), { wrapper });

    await waitFor(() => expect(result.current).toBe('absent'));
  });

  it.each([404, 403])('is absent when the request fails with %s', async (status) => {
    axiosMock.onGet(criteriaUrl).reply(status);

    const { result } = renderHook(() => useCompetencyCriteriaState(courseId), { wrapper });

    await waitFor(() => expect(result.current).toBe('absent'));
    expect(requestsTo(criteriaUrl)).toHaveLength(1);
  });

  const flushTimers = () => act(() => new Promise(resolve => setTimeout(resolve, 0)));
  const reconnect = () => act(() => {
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
  });

  it('stays absent while a failed request is refetched on reconnect', async () => {
    axiosMock.onGet(criteriaUrl).reply(404);
    const { result } = renderHook(() => useCompetencyCriteriaState(courseId), { wrapper });
    await waitFor(() => expect(result.current).toBe('absent'));

    let release = () => {};
    axiosMock.onGet(criteriaUrl).reply(() => new Promise(resolve => {
      release = () => resolve([404, {}]);
    }));
    reconnect();
    await waitFor(() => expect(requestsTo(criteriaUrl)).toHaveLength(2));
    await flushTimers();

    expect(requestsTo(criteriaUrl)).toHaveLength(2);
    expect(result.current).toBe('absent');

    release();
    await flushTimers();
  });

  it('is absent from the first render when remounted after a failed request', async () => {
    axiosMock.onGet(criteriaUrl).reply(404);
    const first = renderHook(() => useCompetencyCriteriaState(courseId), { wrapper });
    await waitFor(() => expect(first.result.current).toBe('absent'));
    first.unmount();

    const states: string[] = [];
    renderHook(() => {
      const state = useCompetencyCriteriaState(courseId);
      states.push(state);
      return state;
    }, { wrapper });
    await flushTimers();

    expect(states[0]).toBe('absent');
  });

  it('becomes present when a later request returns criteria after a failure', async () => {
    axiosMock.onGet(criteriaUrl).reply(404);
    const { result } = renderHook(() => useCompetencyCriteriaState(courseId), { wrapper });
    await waitFor(() => expect(result.current).toBe('absent'));

    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);
    reconnect();

    await waitFor(() => expect(result.current).toBe('present'));
  });

  it('stays absent while a failed request is refetched by an invalidation', async () => {
    axiosMock.onGet(criteriaUrl).reply(404);
    const { result } = renderHook(() => useCompetencyCriteriaState(courseId), { wrapper });
    await waitFor(() => expect(result.current).toBe('absent'));

    let release = () => {};
    axiosMock.onGet(criteriaUrl).reply(() => new Promise(resolve => {
      release = () => resolve([404, {}]);
    }));
    act(() => {
      queryClient.invalidateQueries();
    });
    await act(() => new Promise(resolve => setTimeout(resolve, 0)));

    expect(requestsTo(criteriaUrl)).toHaveLength(2);
    expect(result.current).toBe('absent');

    release();
    await act(() => new Promise(resolve => setTimeout(resolve, 0)));
  });

  it('is absent after a 500, with two requests in total', async () => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
    axiosMock.onGet(criteriaUrl).reply(500);

    const { result } = renderHook(() => useCompetencyCriteriaState(courseId), { wrapper });

    await waitFor(() => expect(result.current).toBe('absent'));
    expect(requestsTo(criteriaUrl)).toHaveLength(2);
  });

  it.each([
    ['present', criteriaBody],
    ['absent', makeResponse({})],
  ] as const)('stays %s when the cached criteria fail to refetch', async (state, body) => {
    axiosMock.onGet(criteriaUrl).reply(200, body);
    const { result } = renderHook(() => useCompetencyCriteriaState(courseId), { wrapper });
    await waitFor(() => expect(result.current).toBe(state));

    axiosMock.onGet(criteriaUrl).reply(404);
    await act(() => queryClient.refetchQueries());
    // The query client hands updates to React on a timer, so wait a tick for them.
    await act(() => new Promise(resolve => setTimeout(resolve, 0)));

    expect(requestsTo(criteriaUrl)).toHaveLength(2);
    expect(queryClient.getQueryState([appId, 'courseCriteria', courseId])?.status).toBe('error');
    expect(result.current).toBe(state);
  });

  it('adds no request to the one the panel makes', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, makeResponse({}));

    const panel = renderHook(() => useCompetencyCards(courseId), { wrapper });
    const state = renderHook(() => useCompetencyCriteriaState(courseId), { wrapper });

    await waitFor(() => expect(state.result.current).toBe('absent'));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(panel.result.current.isReady).toBe(false);
    expect(requestsTo(criteriaUrl)).toHaveLength(1);
  });
});

describe('useCompetencyStatuses', () => {
  const courseId = 'course-v1:Org1+Python100+Fall2026';
  const usageKey = 'block-v1:Org1+Python100+Fall2026+type@sequential+block@s1';
  let axiosMock: MockAdapter;
  let loggingService: { logError: jest.Mock };
  let queryClient: QueryClient;
  let criteriaUrl: string;
  let outlineUrl: string;
  let statusesUrl: string;
  let progressUrl: string;

  const criteriaBody = makeResponse({
    taxonomies: [{ id: 1, name: 'Python' }],
    competencies: [makeCompetency(1, 1, ['Root Cause Analysis'])],
    groups: makeGroupChain([1]),
    criteria: [{
      id: 1, group_id: bottomTierGroupId(1), object_id: usageKey, rule_type: 'Grade', rule_payload: gradeRule('gte', 0.75),
    }],
  });
  const outlineBody = { course_key: courseId, outline: makeOutline({ [usageKey]: 'Quiz A' }) };
  const statusesBody = makeStatuses({ 1: 'Demonstrated' });
  const progressBody = makeProgress([{ block_key: usageKey, percent_graded: 0.95 }]);

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    ({ loggingService } = initializeMockApp() as unknown as { loggingService: { logError: jest.Mock } });
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    queryClient = new QueryClient();
    const lms = getSiteConfig().lmsBaseUrl;
    criteriaUrl = `${lms}/api/cbe/v1/courses/${courseId}/criteria/`;
    outlineUrl = `${lms}/api/learning_sequences/v1/course_outline/${courseId}`;
    statusesUrl = `${lms}/api/cbe/v1/courses/${courseId}/competency-statuses/`;
    progressUrl = `${lms}/api/course_home/v1/progress/${courseId}`;
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    axiosMock.restore();
    queryClient.clear();
  });

  // Requests that fail retry at once, so a failure settles without waiting out the backoff.
  const makeFastRetryClient = () => new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  const requestsTo = (url: string) => axiosMock.history.get.filter(request => request.url === url);
  const requestsStartingWith = (url: string) => axiosMock.history.get.filter(request => request.url?.startsWith(url));
  const flushTimers = () => act(() => new Promise(resolve => setTimeout(resolve, 0)));
  const answerAll = () => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);
    axiosMock.onGet(outlineUrl).reply(200, outlineBody);
    axiosMock.onGet(statusesUrl).reply(200, statusesBody);
    axiosMock.onGet(progressUrl).reply(200, progressBody);
  };

  it.each([
    ['the course has none', () => axiosMock.onGet(criteriaUrl).reply(200, makeResponse({}))],
    ['the criteria request fails', () => axiosMock.onGet(criteriaUrl).reply(404)],
  ])('requests nothing but the criteria when %s', async (_name, answer) => {
    answer();

    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    await flushTimers();
    expect(result.current).toEqual({ isPending: false, statuses: null });
    expect(requestsTo(criteriaUrl)).toHaveLength(1);
    expect(axiosMock.history.get).toHaveLength(1);
  });

  it('is pending, then has the criterion statuses once all four requests succeed', async () => {
    answerAll();

    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });

    expect(result.current.isPending).toBe(true);
    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.statuses?.criteria.get(1)).toEqual({
      status: 'Demonstrated', percentGraded: 0.95,
    });
  });

  it('has the tag statuses once all four requests succeed', async () => {
    answerAll();
    axiosMock.onGet(statusesUrl).reply(200, makeStatuses({ 1: 'Demonstrated' }, [tagStatus(1, 'Demonstrated')]));

    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.statuses?.tags.get(1)).toEqual({ status: 'Demonstrated', demonstratedInCourse: null });
  });

  it.each([
    ['Available', 'no learner is targeted', undefined, 42],
    ['Available', 'the targeted id is the signed-in user\'s', '42', 42],
    ['Available', 'the targeted id has leading zeros and is the signed-in user\'s', '042', 42],
    ['Available', 'the targeted id has a plus sign', '+42', 42],
    ['Available', 'the targeted id has a plus sign and is another user\'s', '+43', 42],
    ['Available', 'the targeted id is not a number', 'abc', 42],
    ['Available', 'no user is signed in', '43', null],
    ['Demonstrated', 'another learner is targeted', '43', 42],
  ])('gives the tag status %s when a started named row is missing from the progress scores and %s', async (
    expectedStatus, _name, targetUserId, viewerId,
  ) => {
    axiosMock.restore();
    initializeMockApp({
      authenticatedUser: viewerId === null ? null : {
        userId: viewerId, username: 'viewer', email: 'viewer@example.com', name: 'Viewer', administrator: false, roles: [],
      },
    });
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    const withTag = makeStatuses({ 1: 'Demonstrated' }, [tagStatus(1, 'Demonstrated')]);
    const missingRow = makeProgress([{ block_key: 'other' }]);
    answerAll();
    axiosMock.onGet(statusesUrl).reply(200, withTag);
    axiosMock.onGet(progressUrl).reply(200, missingRow);
    if (targetUserId !== undefined) {
      const encoded = encodeURIComponent(targetUserId);
      axiosMock.onGet(`${statusesUrl}?learner_id=${encoded}`).reply(200, withTag);
      axiosMock.onGet(`${progressUrl}/${encoded}`).reply(200, missingRow);
    }

    const { result } = renderHook(() => useCompetencyStatuses(courseId, targetUserId), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.statuses?.tags.get(1)?.status).toBe(expectedStatus);
  });

  it.each([
    ['absent', undefined],
    ['not an array', 'x'],
    ['an object that is not an array', {}],
    ['holding an entry with no tag_id', [{ status: 'Demonstrated' }]],
    ['holding an entry whose tag_id is a string', [{ tag_id: '1', status: 'Demonstrated' }]],
  ])('has no statuses and logs once when student_competency_statuses is %s', async (_name, value) => {
    answerAll();
    axiosMock.onGet(statusesUrl).reply(200, {
      student_competency_criteria_statuses: [], student_competency_statuses: value,
    });

    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    await flushTimers();
    expect(result.current.statuses).toBeNull();
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
  });

  it('has no statuses while the progress request is unanswered', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);
    axiosMock.onGet(outlineUrl).reply(200, outlineBody);
    axiosMock.onGet(statusesUrl).reply(200, makeStatuses({ 1: 'Demonstrated' }, [tagStatus(1, 'Demonstrated')]));
    axiosMock.onGet(progressUrl).reply(() => new Promise(() => {}));

    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });

    await waitFor(() => expect(requestsTo(statusesUrl)).toHaveLength(1));
    await waitFor(() => expect(requestsTo(outlineUrl)).toHaveLength(1));
    await flushTimers();
    await flushTimers();
    expect(result.current).toEqual({ isPending: true, statuses: null });
    expect(loggingService.logError).not.toHaveBeenCalled();
  });

  it('stays pending with no statuses while the statuses request is unanswered', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);
    axiosMock.onGet(outlineUrl).reply(200, outlineBody);
    axiosMock.onGet(progressUrl).reply(200, progressBody);
    axiosMock.onGet(statusesUrl).reply(() => new Promise(() => {}));

    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });

    await waitFor(() => expect(requestsTo(progressUrl)).toHaveLength(1));
    await waitFor(() => expect(requestsTo(outlineUrl)).toHaveLength(1));
    await flushTimers();
    await flushTimers();
    expect(result.current).toEqual({ isPending: true, statuses: null });
    expect(loggingService.logError).not.toHaveBeenCalled();
  });

  it('settles with no statuses after a 404 on the statuses request, which is logged and not retried', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);
    axiosMock.onGet(outlineUrl).reply(200, outlineBody);
    axiosMock.onGet(progressUrl).reply(200, progressBody);
    axiosMock.onGet(statusesUrl).reply(404);

    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.statuses).toBeNull();
    expect(requestsTo(statusesUrl)).toHaveLength(1);
    expect(loggingService.logError).toHaveBeenCalled();
  });

  it('retries a 500 on the statuses request once, then settles with no statuses', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);
    axiosMock.onGet(outlineUrl).reply(200, outlineBody);
    axiosMock.onGet(progressUrl).reply(200, progressBody);
    axiosMock.onGet(statusesUrl).reply(500);
    queryClient = makeFastRetryClient();

    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.statuses).toBeNull();
    expect(requestsTo(statusesUrl)).toHaveLength(2);
  });

  it('has no statuses when the progress request fails', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);
    axiosMock.onGet(outlineUrl).reply(200, outlineBody);
    axiosMock.onGet(statusesUrl).reply(200, statusesBody);
    axiosMock.onGet(progressUrl).reply(500);
    queryClient = makeFastRetryClient();

    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.statuses).toBeNull();
  });

  it('has no statuses when the outline request fails', async () => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);
    axiosMock.onGet(outlineUrl).reply(404);
    axiosMock.onGet(statusesUrl).reply(200, statusesBody);
    axiosMock.onGet(progressUrl).reply(200, progressBody);

    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.statuses).toBeNull();
  });

  it('requests the given learner when targetUserId is set', async () => {
    answerAll();
    axiosMock.onGet(`${statusesUrl}?learner_id=42`).reply(200, statusesBody);
    axiosMock.onGet(`${progressUrl}/42`).reply(200, progressBody);

    const { result } = renderHook(() => useCompetencyStatuses(courseId, '42'), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.statuses).not.toBeNull();
    expect(requestsTo(`${statusesUrl}?learner_id=42`)).toHaveLength(1);
    expect(requestsTo(`${progressUrl}/42`)).toHaveLength(1);
    expect(requestsStartingWith(statusesUrl)).toHaveLength(1);
  });

  it('drops the previous learner\'s statuses at once when targetUserId changes', async () => {
    answerAll();
    axiosMock.onGet(`${statusesUrl}?learner_id=42`).reply(200, statusesBody);
    axiosMock.onGet(`${progressUrl}/42`).reply(200, progressBody);
    axiosMock.onGet(`${statusesUrl}?learner_id=43`).reply(200, makeStatuses({ 1: 'Demonstrated' }));
    axiosMock.onGet(`${progressUrl}/43`).reply(200, makeProgress([{ block_key: usageKey, percent_graded: 0.5 }]));

    const { result, rerender } = renderHook(({ id }) => useCompetencyStatuses(courseId, id), {
      wrapper,
      initialProps: { id: '42' },
    });
    await waitFor(() => expect(result.current.statuses?.criteria.get(1)?.percentGraded).toBe(0.95));

    rerender({ id: '43' });

    expect(result.current).toEqual({ isPending: true, statuses: null });
    await waitFor(() => expect(result.current.statuses?.criteria.get(1)?.percentGraded).toBe(0.5));
  });

  it('shows no statuses when targetUserId returns to a learner within the same tick until fresh ones load', async () => {
    answerAll();
    axiosMock.onGet(`${statusesUrl}?learner_id=42`).reply(200, statusesBody);
    axiosMock.onGet(`${progressUrl}/42`).reply(200, progressBody);
    axiosMock.onGet(`${statusesUrl}?learner_id=43`).reply(200, makeStatuses({ 1: 'PartiallyAttempted' }));
    axiosMock.onGet(`${progressUrl}/43`).reply(200, progressBody);

    const { result, rerender } = renderHook(({ id }) => useCompetencyStatuses(courseId, id), {
      wrapper,
      initialProps: { id: '42' },
    });
    await waitFor(() => expect(result.current.statuses?.criteria.get(1)?.status).toBe('Demonstrated'));
    axiosMock.onGet(`${statusesUrl}?learner_id=42`).reply(200, makeStatuses({ 1: 'AttemptedNotDemonstrated' }));

    rerender({ id: '43' });
    rerender({ id: '42' });

    expect(result.current).toEqual({ isPending: true, statuses: null });
    await waitFor(() => expect(result.current.statuses?.criteria.get(1)?.status).toBe('AttemptedNotDemonstrated'));
  });

  const mountAndUnmountAfterSuccess = async () => {
    answerAll();
    const first = renderHook(() => useCompetencyStatuses(courseId), { wrapper });
    await waitFor(() => expect(first.result.current.statuses).not.toBeNull());
    first.unmount();
  };

  it('shows no statuses on a same-tick remount until fresh ones load', async () => {
    await mountAndUnmountAfterSuccess();
    axiosMock.onGet(statusesUrl).reply(200, makeStatuses({ 1: 'AttemptedNotDemonstrated' }));

    const seen: { status: string | undefined; isPending: boolean }[] = [];
    const second = renderHook(() => {
      const value = useCompetencyStatuses(courseId);
      seen.push({ status: value.statuses?.criteria.get(1)?.status, isPending: value.isPending });
      return value;
    }, { wrapper });

    expect(seen[0]).toEqual({ status: undefined, isPending: true });
    await waitFor(() => expect(second.result.current.statuses?.criteria.get(1)?.status).toBe('AttemptedNotDemonstrated'));
    expect(seen.map(entry => entry.status)).not.toContain('Demonstrated');
    expect(requestsTo(statusesUrl)).toHaveLength(2);
  });

  it('never shows the earlier statuses when a same-tick remount\'s request fails', async () => {
    await mountAndUnmountAfterSuccess();
    axiosMock.onGet(statusesUrl).reply(404);

    const seen: (string | undefined)[] = [];
    const second = renderHook(() => {
      const value = useCompetencyStatuses(courseId);
      seen.push(value.statuses?.criteria.get(1)?.status);
      return value;
    }, { wrapper });

    await waitFor(() => expect(second.result.current.isPending).toBe(false));
    await flushTimers();
    expect(second.result.current).toEqual({ isPending: false, statuses: null });
    expect(seen).not.toContain('Demonstrated');
  });

  it('does not refetch on reconnect', async () => {
    answerAll();
    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });
    await waitFor(() => expect(result.current.statuses).not.toBeNull());

    act(() => {
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });
    await flushTimers();
    await new Promise(resolve => setTimeout(resolve, 100));
    await flushTimers();

    expect(requestsTo(statusesUrl)).toHaveLength(1);
    expect(requestsTo(progressUrl)).toHaveLength(1);
  });

  it('does not refetch on window focus', async () => {
    answerAll();
    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });
    await waitFor(() => expect(result.current.statuses).not.toBeNull());

    act(() => {
      window.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('focus'));
    });
    await flushTimers();
    await new Promise(resolve => setTimeout(resolve, 100));
    await flushTimers();

    expect(requestsTo(statusesUrl)).toHaveLength(1);
    expect(requestsTo(progressUrl)).toHaveLength(1);
  });

  it('drops the statuses and progress queries from the cache once the hook unmounts', async () => {
    answerAll();
    const { result, unmount } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });
    await waitFor(() => expect(result.current.statuses).not.toBeNull());
    const learnerQueries = () => queryClient.getQueryCache().findAll()
      .filter(query => ['competencyStatuses', 'progressScores'].includes(query.queryKey[1] as string));
    expect(learnerQueries()).toHaveLength(2);

    unmount();
    await flushTimers();
    await new Promise(resolve => setTimeout(resolve, 20));

    expect(learnerQueries()).toHaveLength(0);
  });

  it.each([
    ['statuses', {}, progressBody],
    ['progress', statusesBody, { section_scores: [{}] }],
  ])('settles with no statuses and logs an error when the %s body is malformed', async (_name, statuses, progress) => {
    axiosMock.onGet(criteriaUrl).reply(200, criteriaBody);
    axiosMock.onGet(outlineUrl).reply(200, outlineBody);
    axiosMock.onGet(statusesUrl).reply(200, statuses);
    axiosMock.onGet(progressUrl).reply(200, progress);

    const { result } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    await flushTimers();
    expect(result.current.statuses).toBeNull();
    expect(loggingService.logError).toHaveBeenCalledTimes(1);
  });

  it('returns the same statuses object across renders while the data is unchanged', async () => {
    answerAll();
    const { result, rerender } = renderHook(() => useCompetencyStatuses(courseId), { wrapper });
    await waitFor(() => expect(result.current.statuses).not.toBeNull());
    const first = result.current.statuses;

    rerender();

    expect(result.current.statuses).toBe(first);
  });
});
