import { screen } from '@testing-library/react';

import renderAtProgressRoute from '@src/tests/renderAtProgressRoute';

import useTargetUserId from './useTargetUserId';

const Probe = () => <div data-testid="probe">{useTargetUserId() ?? 'none'}</div>;

const renderAt = (path: string) => renderAtProgressRoute(<Probe />, path);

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
