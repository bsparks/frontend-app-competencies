import { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

/**
 * Renders an element at a path under the two Progress routes the Learning
 * app declares: the learner's own and the staff view of one learner.
 */
const renderAtProgressRoute = (element: ReactElement, path: string) => render(
  <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Routes>
      <Route path="progress" element={element} />
      <Route path="progress/:targetUserId" element={element} />
    </Routes>
  </MemoryRouter>,
);

export default renderAtProgressRoute;
