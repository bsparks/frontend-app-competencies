import MockAdapter from 'axios-mock-adapter';
import { getAuthenticatedHttpClient, getSiteConfig, initializeMockApp } from '@openedx/frontend-base';

import { getCourseCompetencyCriteria, getCourseOutline } from './api';

describe('competency data requests', () => {
  const courseId = 'course-v1:Org1+Python100+Fall2026';
  let axiosMock: MockAdapter;

  beforeEach(() => {
    initializeMockApp();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
  });

  afterEach(() => {
    axiosMock.restore();
  });

  it('requests the course criteria without query parameters and returns the body unchanged', async () => {
    const url = `${getSiteConfig().lmsBaseUrl}/api/cbe/v1/courses/${courseId}/criteria/`;
    const body = {
      taxonomies: [{ id: 1, name: 'Python' }],
      competencies: [],
      groups: [],
      criteria: [{
        id: 5, group_id: 2, object_id: 'block-v1:x', rule_type: 'grade', rule_payload: { minimum_grade: 80 },
      }],
    };
    axiosMock.onGet(url).reply(200, body);

    const result = await getCourseCompetencyCriteria(courseId);

    expect(result).toEqual(body);
    expect(result.criteria[0].rule_payload).toEqual({ minimum_grade: 80 });
    expect(axiosMock.history.get).toHaveLength(1);
    expect(axiosMock.history.get[0].url).toBe(url);
    expect(axiosMock.history.get[0].params).toBeUndefined();
  });

  it('requests the course outline and returns its outline object', async () => {
    const url = `${getSiteConfig().lmsBaseUrl}/api/learning_sequences/v1/course_outline/${courseId}`;
    const sequenceKey = 'block-v1:Org1+Python100+Fall2026+type@sequential+block@s1';
    const outline = {
      sections: [{ id: 'sec1', title: 'Section 1', sequence_ids: [sequenceKey] }],
      sequences: { [sequenceKey]: { title: 'Sequence 1' } },
    };
    axiosMock.onGet(url).reply(200, { course_key: courseId, outline });

    const result = await getCourseOutline(courseId);

    expect(result).toEqual(outline);
    expect(result.sequences[sequenceKey]).toEqual({ title: 'Sequence 1' });
    expect(axiosMock.history.get[0].url).toBe(url);
  });
});
