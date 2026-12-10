import { getAuthenticatedHttpClient, getSiteConfig } from '@openedx/frontend-base';

import type { CompetencyStatusesResponse, CourseCriteriaResponse, CourseOutline, ProgressScoresResponse } from './types';

/**
 * Resolves to the response body unchanged, in snake_case.
 */
export const getCourseCompetencyCriteria = async (courseId: string): Promise<CourseCriteriaResponse> => {
  const url = `${getSiteConfig().lmsBaseUrl}/api/cbe/v1/courses/${courseId}/criteria/`;
  const { data } = await getAuthenticatedHttpClient().get(url);
  return data;
};

/**
 * Resolves to the response's `outline` object, unchanged. The request sends no `user`
 * parameter, so the LMS applies the requesting user's visibility and honors masquerade. The
 * panel needs both: staff see every subsection by name, and staff viewing as a learner see
 * what that learner sees.
 */
export const getCourseOutline = async (courseId: string): Promise<CourseOutline> => {
  const url = `${getSiteConfig().lmsBaseUrl}/api/learning_sequences/v1/course_outline/${courseId}`;
  const { data } = await getAuthenticatedHttpClient().get(url);
  return data.outline;
};

/**
 * Resolves to the learner's recorded competency criterion statuses, unchanged. Without
 * `targetUserId` the request is for the requesting user; with it, the request names that
 * learner through `learner_id`.
 */
export const getCompetencyStatuses = async (
  courseId: string,
  targetUserId?: string,
): Promise<CompetencyStatusesResponse> => {
  const query = targetUserId ? `?learner_id=${encodeURIComponent(targetUserId)}` : '';
  const url = `${getSiteConfig().lmsBaseUrl}/api/cbe/v1/courses/${courseId}/competency-statuses/${query}`;
  const { data } = await getAuthenticatedHttpClient().get(url);
  return data;
};

/**
 * Resolves to the Progress API's response, unchanged. Without `targetUserId` the request is
 * for the requesting user; with it, the request names that learner in the path.
 */
export const getProgressScores = async (
  courseId: string,
  targetUserId?: string,
): Promise<ProgressScoresResponse> => {
  const suffix = targetUserId ? `/${encodeURIComponent(targetUserId)}` : '';
  const url = `${getSiteConfig().lmsBaseUrl}/api/course_home/v1/progress/${courseId}${suffix}`;
  const { data } = await getAuthenticatedHttpClient().get(url);
  return data;
};
