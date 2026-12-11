import { useMemo } from 'react';
import { getAuthenticatedUser, logError } from '@openedx/frontend-base';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { appId } from '@src/constants';

import { getCompetencyStatuses, getCourseCompetencyCriteria, getCourseOutline, getProgressScores } from './api';
import { buildCompetencyCards } from './buildCompetencyCards';
import { buildCompetencyStatuses } from './buildCompetencyStatuses';
import { shouldRetryCriteriaQuery, shouldRetryQuery, useQueryErrorLogging } from './queryErrorLogging';
import type {
  CompetencyStatuses, CompetencyStatusesResponse, CourseCriteriaResponse, CourseOutline, ProgressScoresResponse,
  TaxonomySection,
} from './types';

const queryOptions = {
  staleTime: 5 * 60 * 1000,
  refetchOnWindowFocus: false,
  retry: shouldRetryQuery,
} as const;

/** Whether the course has at least one competency criterion. */
export const hasCompetencyCriteria = (data: CourseCriteriaResponse | undefined): boolean => (
  (data?.criteria.length ?? 0) > 0
);

/** Loads the course's competency criteria on the shell's query client. */
export const useCourseCompetencyCriteria = (courseId: string): UseQueryResult<CourseCriteriaResponse> => {
  useQueryErrorLogging();
  return useQuery({
    ...queryOptions,
    retry: shouldRetryCriteriaQuery,
    queryKey: [appId, 'courseCriteria', courseId],
    queryFn: () => getCourseCompetencyCriteria(courseId),
  });
};

export type CompetencyCriteriaState = 'loading' | 'present' | 'absent';

/**
 * Whether the course's competency criteria are known to exist.
 *
 * `loading` until the criteria request settles; then `present` or `absent` by the criteria data.
 * A failed request with no data is `absent`. Once a request for the course has failed, the state
 * stays `absent` while a later request for it is pending, and becomes `present` only if a later
 * request returns criteria. Cached data stays authoritative when a background refetch fails.
 * Shares the criteria query, so it adds no request.
 */
export const useCompetencyCriteriaState = (courseId: string): CompetencyCriteriaState => {
  const { data, isError, errorUpdateCount } = useCourseCompetencyCriteria(courseId);
  if (data !== undefined) {
    return hasCompetencyCriteria(data) ? 'present' : 'absent';
  }
  // A fetch resets a query without data to pending and drops its error, but keeps the count.
  return isError || errorUpdateCount > 0 ? 'absent' : 'loading';
};

/** Loads the course outline on the shell's query client; waits until `enabled`. */
export const useCourseOutline = (courseId: string, { enabled }: { enabled: boolean }): UseQueryResult<CourseOutline> => {
  useQueryErrorLogging();
  return useQuery({
    ...queryOptions,
    queryKey: [appId, 'courseOutline', courseId],
    queryFn: () => getCourseOutline(courseId),
    enabled,
  });
};

/**
 * Loads the course's competency cards.
 *
 * `isReady` is true once the course has criteria, both requests have succeeded, and the
 * response yields at least one card; `sections` is empty whenever `isReady` is false. A course
 * without criteria does not request the outline.
 */
export const useCompetencyCards = (courseId: string): { sections: TaxonomySection[]; isReady: boolean } => {
  const criteria = useCourseCompetencyCriteria(courseId);
  const hasCriteria = hasCompetencyCriteria(criteria.data);
  const outline = useCourseOutline(courseId, { enabled: hasCriteria });
  const criteriaData = criteria.data;
  const outlineData = outline.data;
  const hasBoth = hasCriteria && outlineData !== undefined;
  const sections = useMemo(
    () => (hasBoth && criteriaData && outlineData ? buildCompetencyCards(criteriaData, outlineData) : []),
    [hasBoth, criteriaData, outlineData],
  );
  return { sections, isReady: sections.length > 0 };
};

/** Options of the two per-learner queries: always refetched on mount, never in the background. */
const learnerQueryOptions = {
  staleTime: 0,
  gcTime: 0,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: shouldRetryCriteriaQuery,
} as const;

const useStoredStatuses = (
  courseId: string,
  targetUserId: string | undefined,
  enabled: boolean,
): UseQueryResult<CompetencyStatusesResponse> => {
  useQueryErrorLogging();
  return useQuery({
    ...learnerQueryOptions,
    queryKey: [appId, 'competencyStatuses', courseId, targetUserId ?? null],
    queryFn: () => getCompetencyStatuses(courseId, targetUserId),
    enabled,
  });
};

const useProgressScores = (
  courseId: string,
  targetUserId: string | undefined,
  enabled: boolean,
): UseQueryResult<ProgressScoresResponse> => {
  useQueryErrorLogging();
  return useQuery({
    ...learnerQueryOptions,
    queryKey: [appId, 'progressScores', courseId, targetUserId ?? null],
    queryFn: () => getProgressScores(courseId, targetUserId),
    enabled,
  });
};

/**
 * Loads the status each named subsection row shows, and the status of each competency tag, for
 * the requesting user or for `targetUserId`.
 *
 * `isPending` is true while the criteria state is undecided, and then until the outline, the
 * recorded statuses, and the progress scores have each answered or failed; it is false for a course
 * without criteria. `statuses` is null unless all four requests succeeded and the joined result
 * could be built; a failure to build is logged.
 *
 * The statuses and scores are requested afresh on every mount and for every `targetUserId`, so
 * the result never shows another learner's data. Statuses and scores fetched before this mount
 * count as absent, even when an earlier mount ended in the same tick, so the result never shows
 * an earlier mount's data either. A request that fails after mount settles with `statuses` null.
 */
export const useCompetencyStatuses = (
  courseId: string,
  targetUserId?: string,
): { isPending: boolean; statuses: CompetencyStatuses | null } => {
  const criteriaState = useCompetencyCriteriaState(courseId);
  const criteria = useCourseCompetencyCriteria(courseId);
  const hasCriteria = criteriaState === 'present';
  const outline = useCourseOutline(courseId, { enabled: hasCriteria });
  const stored = useStoredStatuses(courseId, targetUserId, hasCriteria);
  const progress = useProgressScores(courseId, targetUserId, hasCriteria);

  // `gcTime: 0` removes a query on a timer, so a remount, or a switch back to an earlier key, in the
  // same tick can still find that query's earlier data. Only data fetched since this hook started
  // on the current key counts.
  const freshData = <T,>(query: UseQueryResult<T>): T | undefined => (
    query.isFetchedAfterMount && query.isSuccess ? query.data : undefined
  );

  const criteriaData = criteria.data;
  const outlineData = outline.data;
  const storedData = freshData(stored);
  const progressData = freshData(progress);
  const viewerId = getAuthenticatedUser()?.userId;
  const isStaffRoute = targetUserId !== undefined && /^\d+$/.test(targetUserId)
    && viewerId !== undefined && Number(targetUserId) !== viewerId;
  const statuses = useMemo(() => {
    if (!hasCriteria || !criteriaData || !outlineData || !storedData || !progressData) {
      return null;
    }
    try {
      return buildCompetencyStatuses(criteriaData, outlineData, storedData, progressData, new Date(), {
        isStaffRoute,
      });
    } catch (error) {
      logError(error as Error);
      return null;
    }
  }, [hasCriteria, criteriaData, outlineData, storedData, progressData, isStaffRoute]);

  const settled = (query: UseQueryResult) => query.data !== undefined || query.isError;
  const settledAfterMount = (query: UseQueryResult) => query.isFetchedAfterMount;
  const isPending = criteriaState === 'loading'
    || (hasCriteria && !(settled(outline) && settledAfterMount(stored) && settledAfterMount(progress)));
  return { isPending, statuses };
};
