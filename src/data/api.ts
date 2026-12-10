import { getAuthenticatedHttpClient, getSiteConfig } from '@openedx/frontend-base';

import type { CourseCriteriaResponse, CourseOutline } from './types';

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
