import { getAuthenticatedHttpClient, getSiteConfig } from '@openedx/frontend-base';

import type { CourseCriteriaResponse, CourseOutline } from './types';

/**
 * Fetches the competency criteria configured for a course.
 *
 * Resolves to the response body unchanged (snake_case keys).
 */
export const getCourseCompetencyCriteria = async (courseId: string): Promise<CourseCriteriaResponse> => {
  const url = `${getSiteConfig().lmsBaseUrl}/api/cbe/v1/courses/${courseId}/criteria/`;
  const { data } = await getAuthenticatedHttpClient().get(url);
  return data;
};

/**
 * Fetches the course outline (sections and sequences) from the learning sequences API.
 *
 * Resolves to the `outline` object of the response body, unchanged.
 */
export const getCourseOutline = async (courseId: string): Promise<CourseOutline> => {
  const url = `${getSiteConfig().lmsBaseUrl}/api/learning_sequences/v1/course_outline/${courseId}`;
  const { data } = await getAuthenticatedHttpClient().get(url);
  return data.outline;
};
