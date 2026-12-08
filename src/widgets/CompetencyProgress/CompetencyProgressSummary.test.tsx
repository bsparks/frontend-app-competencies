import { render, screen } from '@testing-library/react';

import CompetencyProgressSummary from './CompetencyProgressSummary';

const courseId = 'course-v1:edX+DemoX+Demo_Course';

describe('CompetencyProgressSummary', () => {
  it('shows the placeholder and the course', () => {
    render(<CompetencyProgressSummary courseId={courseId} />);
    expect(screen.getByText('A competency summary will appear here.')).toBeInTheDocument();
    expect(screen.getByText('Course: course-v1:edX+DemoX+Demo_Course')).toBeInTheDocument();
  });

  it('lets a long course key wrap', () => {
    render(<CompetencyProgressSummary courseId={courseId} />);
    expect(screen.getByText('Course: course-v1:edX+DemoX+Demo_Course')).toHaveClass('text-break');
  });

  it('names no learner when no learner is passed', () => {
    render(<CompetencyProgressSummary courseId={courseId} />);
    expect(screen.queryByText(/^Learner:/)).not.toBeInTheDocument();
  });

  it('names the learner when a learner is passed', () => {
    render(<CompetencyProgressSummary courseId={courseId} targetUserId="42" />);
    expect(screen.getByText('Learner: 42')).toBeInTheDocument();
    expect(screen.getByText('Learner: 42')).toHaveClass('text-break');
  });
});
