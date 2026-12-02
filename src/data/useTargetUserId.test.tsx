import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import useTargetUserId from './useTargetUserId';

const Probe = () => <div data-testid="probe">{useTargetUserId() ?? 'none'}</div>;

const renderAt = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="progress" element={<Probe />} />
      <Route path="progress/:targetUserId" element={<Probe />} />
    </Routes>
  </MemoryRouter>,
);

describe('useTargetUserId', () => {
  it('returns the learner on the staff route', () => {
    renderAt('/progress/42');
    expect(screen.getByTestId('probe')).toHaveTextContent('42');
  });

  it('returns undefined on the learner route', () => {
    renderAt('/progress');
    expect(screen.getByTestId('probe')).toHaveTextContent('none');
  });
});
