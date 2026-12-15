import { screen } from '@testing-library/react';
import { collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors } from '@src/tests/libraryTestNoise';
import renderWithProviders from '@src/tests/renderWithProviders';
import SunburstLegend from './SunburstLegend';

describe('SunburstLegend', () => {
  let unexpectedErrors: unknown[][];

  beforeEach(() => {
    unexpectedErrors = collectUnexpectedConsoleErrors();
  });

  afterEach(() => expectNoUnexpectedConsoleErrors(unexpectedErrors));

  it('lists the four statuses in order', () => {
    renderWithProviders(<SunburstLegend />);
    expect(screen.getAllByRole('listitem').map(item => item.textContent)).toEqual([
      'Demonstrated', 'Available', 'Partially Attempted', 'Not Demonstrated',
    ]);
  });

  it('gives each entry one icon, hidden from assistive technology', () => {
    renderWithProviders(<SunburstLegend />);
    screen.getAllByRole('listitem').forEach(item => {
      const svgs = item.querySelectorAll('svg');
      expect(svgs).toHaveLength(1);
      expect(svgs[0].closest('[aria-hidden="true"]')).not.toBeNull();
    });
  });
});
