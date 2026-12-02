import { ComponentType } from 'react';
import { initializeMockApp } from '@openedx/frontend-base';
import { screen } from '@testing-library/react';

import renderAtProgressRoute from '@src/tests/renderAtProgressRoute';

import slots from './slots';

jest.mock('./CompetencyProgressPanel', () => () => {
  throw new Error('panel failed to render');
});

const courseId = 'course-v1:edX+DemoX+Demo_Course';

const registeredComponents = () => slots.map(
  (operation) => (operation as unknown as { component: ComponentType<{ courseId: string }> }).component,
);

describe('CompetencyProgress slot operations', () => {
  let loggingService: { logError: jest.Mock };

  beforeEach(() => {
    ({ loggingService } = initializeMockApp());
    // React reports the thrown error to the console as well.
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders nothing for a widget that throws, and keeps its sibling', () => {
    const [Panel, Summary] = registeredComponents();

    renderAtProgressRoute(
      <>
        <div data-testid="panel-wrapper"><Panel courseId={courseId} /></div>
        <div data-testid="summary-wrapper"><Summary courseId={courseId} /></div>
      </>,
      '/progress',
    );

    expect(screen.getByTestId('panel-wrapper')).toBeEmptyDOMElement();
    expect(screen.getByText('A competency summary will appear here.')).toBeInTheDocument();
  });

  it('logs the error a widget throws', () => {
    const [Panel] = registeredComponents();

    renderAtProgressRoute(<Panel courseId={courseId} />, '/progress');

    expect(loggingService.logError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'panel failed to render' }),
      expect.anything(),
    );
  });
});
