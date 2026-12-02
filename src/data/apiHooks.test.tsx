import type { ReactNode } from 'react';
import MockAdapter from 'axios-mock-adapter';
import { getAuthenticatedHttpClient, getSiteConfig, initializeMockApp } from '@openedx/frontend-base';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';

import { appId } from '@src/constants';

import { useCompetencyCards, useCourseCompetencyCriteria } from './apiHooks';
import { buildCompetencyCards } from './buildCompetencyCards';
import { gradeRule, makeCompetency, makeGroupChain, makeOutline, makeResponse } from '@src/tests/competencyFixtures';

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
      id: 1, group_id: 13, object_id: usageKey, rule_type: 'Grade', rule_payload: gradeRule('gte', 0.75),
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
    expect(result.current.sections).toEqual(buildCompetencyCards(criteriaBody, outline));
    expect(result.current.sections.length).toBeGreaterThan(0);
    expect(loggingService.logError).not.toHaveBeenCalled();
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
