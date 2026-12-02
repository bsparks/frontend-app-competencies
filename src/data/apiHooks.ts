import { useMemo } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { appId } from '@src/constants';

import { getCourseCompetencyCriteria, getCourseOutline } from './api';
import { buildCompetencyCards } from './buildCompetencyCards';
import { shouldRetryQuery, useQueryErrorLogging } from './queryErrorLogging';
import type { CourseCriteriaResponse, CourseOutline, TaxonomySection } from './types';

const queryOptions = {
  staleTime: 5 * 60 * 1000,
  refetchOnWindowFocus: false,
  retry: shouldRetryQuery,
} as const;

/** Whether the course has at least one competency criterion. */
export const hasCompetencyCriteria = (data: CourseCriteriaResponse | undefined): boolean => (
  (data?.criteria.length ?? 0) > 0
);

/** Loads the course's competency criteria on the shell's query client, logging a failure once. */
export const useCourseCompetencyCriteria = (courseId: string): UseQueryResult<CourseCriteriaResponse> => {
  useQueryErrorLogging();
  return useQuery({
    ...queryOptions,
    queryKey: [appId, 'courseCriteria', courseId],
    queryFn: () => getCourseCompetencyCriteria(courseId),
  });
};

/** Loads the course outline on the shell's query client, logging a failure once; waits until `enabled`. */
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
 * `isReady` is true only once the course has criteria and both requests have succeeded;
 * until then `sections` is empty. A course without criteria does not request the outline.
 */
export const useCompetencyCards = (courseId: string): { sections: TaxonomySection[]; isReady: boolean } => {
  const criteria = useCourseCompetencyCriteria(courseId);
  const hasCriteria = hasCompetencyCriteria(criteria.data);
  const outline = useCourseOutline(courseId, { enabled: hasCriteria });
  const criteriaData = criteria.data;
  const outlineData = outline.data;
  const isReady = hasCriteria && outlineData !== undefined;
  const sections = useMemo(
    () => (isReady && criteriaData && outlineData ? buildCompetencyCards(criteriaData, outlineData) : []),
    [isReady, criteriaData, outlineData],
  );
  return { sections, isReady };
};
