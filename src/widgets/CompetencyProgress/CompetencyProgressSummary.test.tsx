import { screen } from '@testing-library/react';

import renderAtProgressRoute from '@src/tests/renderAtProgressRoute';

import CompetencyProgressSummary from './CompetencyProgressSummary';

const courseId = 'course-v1:edX+DemoX+Demo_Course';

const renderAt = (path: string) => renderAtProgressRoute(<CompetencyProgressSummary courseId={courseId} />, path);

describe('CompetencyProgressSummary', () => {
  it('shows the placeholder and the course', () => {
    renderAt('/progress');
    expect(screen.getByText('A competency summary will appear here.')).toBeInTheDocument();
    expect(screen.getByText('Course: course-v1:edX+DemoX+Demo_Course')).toBeInTheDocument();
  });

  it('lets a long course key wrap', () => {
    renderAt('/progress');
    expect(screen.getByText('Course: course-v1:edX+DemoX+Demo_Course')).toHaveClass('text-break');
  });

  it('names no learner on the learner route', () => {
    renderAt('/progress');
    expect(screen.queryByText(/^Learner:/)).not.toBeInTheDocument();
  });

  it('names the learner on the staff route', () => {
    renderAt('/progress/42');
    expect(screen.getByText('Learner: 42')).toBeInTheDocument();
    expect(screen.getByText('Learner: 42')).toHaveClass('text-break');
  });
});
