import { IntlProvider } from '@openedx/frontend-base';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { buildCompetencyCards } from '@src/data/buildCompetencyCards';
import {
  ancestorId, bottomTierGroupId, gradeRule, makeCompetency, makeGroupChain, makeOutline, makeResponse,
} from '@src/tests/competencyFixtures';
import { collectUnexpectedConsoleErrors, expectNoUnexpectedConsoleErrors } from '@src/tests/libraryTestNoise';
import renderWithProviders from '@src/tests/renderWithProviders';
import type { CompetencyStatuses, RawCriterion } from '@src/data/types';
import Sunburst from './Sunburst';

const criterion = (id: number, tagId: number, usageKey: string): RawCriterion => ({
  id, group_id: bottomTierGroupId(tagId), object_id: usageKey, rule_type: 'Grade', rule_payload: gradeRule('gte', 0.75),
});

const [section] = buildCompetencyCards(
  makeResponse({
    taxonomies: [{ id: 1, name: 'Workplace Skills' }],
    competencies: [
      makeCompetency(1, 1, ['Critical Thinking', 'Analysis']),
      makeCompetency(2, 1, ['Critical Thinking', 'Inference']),
      makeCompetency(3, 1, ['Communication']),
    ],
    groups: makeGroupChain([1, 2, 3]),
    criteria: [
      criterion(1, 1, 'a'), criterion(2, 1, 'b'), criterion(3, 1, 'c'),
      criterion(4, 2, 'd'), criterion(5, 3, 'e'), criterion(6, 3, 'f'),
    ],
  }),
  makeOutline({ a: 'a', b: 'b', c: 'c', d: 'd', e: 'e', f: 'f' }),
);

const statuses: CompetencyStatuses = {
  tags: new Map([[3, { status: 'Demonstrated', demonstratedInCourse: null }]]),
  criteria: new Map([
    [1, { status: 'PartiallyAttempted', percentGraded: null }],
    [4, { status: 'AttemptedNotDemonstrated', percentGraded: null }],
  ]),
};

const renderChart = (diameter = 320, showTaxonomyName = false) => renderWithProviders(
  <Sunburst section={section} statuses={statuses} diameter={diameter} showTaxonomyName={showTaxonomyName} />,
);
const segment = (container: HTMLElement, id: string) => container.querySelector(`path[data-segment-id="${id}"]`);

describe('Sunburst', () => {
  let unexpectedErrors: unknown[][];

  beforeEach(() => {
    unexpectedErrors = collectUnexpectedConsoleErrors();
  });

  afterEach(() => expectNoUnexpectedConsoleErrors(unexpectedErrors));

  it('draws one path for each tag ring and for the subsection ring', () => {
    const { container } = renderChart();
    expect(container.querySelectorAll('path[data-ring="0"]')).toHaveLength(2);
    expect(container.querySelectorAll('path[data-ring="1"]')).toHaveLength(2);
    expect(container.querySelectorAll('path[data-ring="subsection"]')).toHaveLength(6);
  });

  it('gives each segment its status, a missing one being Available', () => {
    const { container } = renderChart();
    expect(segment(container, 'tag-3')).toHaveAttribute('data-status', 'Demonstrated');
    expect(segment(container, 'tag-1')).toHaveAttribute('data-status', 'Available');
    expect(segment(container, 'criterion-1')).toHaveAttribute('data-status', 'PartiallyAttempted');
    expect(segment(container, 'criterion-4')).toHaveAttribute('data-status', 'AttemptedNotDemonstrated');
    expect(segment(container, 'criterion-2')).toHaveAttribute('data-status', 'Available');
    expect(segment(container, `tag-${ancestorId('Critical Thinking')}`)).toHaveAttribute('data-status', 'Available');
  });

  it('describes the chart in plain text without a taxonomy name', () => {
    const { container } = renderChart(320, false);
    expect(screen.getByRole('img')).toHaveAttribute(
      'aria-label',
      'Summary of your competency statuses. The cards below list every competency and its status.',
    );
    expect(container.querySelector('.competency-sunburst-name')).toBeNull();
  });

  it('names the taxonomy in the text alternative and above the chart, hidden from assistive technology', () => {
    const { container } = renderChart(320, true);
    expect(screen.getByRole('img')).toHaveAttribute(
      'aria-label',
      'Summary of your competency statuses in Workplace Skills. The cards below list every competency and its status.',
    );
    const name = container.querySelector('.competency-sunburst-name');
    expect(name).toHaveTextContent('Workplace Skills');
    expect(name).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows the caption from 320px and hides it below', () => {
    const wide = renderChart(320);
    const caption = wide.container.querySelector('.competency-sunburst-caption');
    expect(caption).toHaveTextContent('Competencies demonstrated');
    expect(caption).toHaveAttribute('aria-hidden', 'true');
    expect(caption).toHaveClass('micro');
    wide.unmount();
    expect(renderChart(319).container.querySelector('.competency-sunburst-caption')).toBeNull();
  });

  it('draws counterclockwise in a right-to-left locale', () => {
    const firstArcSweep = (container: HTMLElement) => container
      .querySelector('path[data-ring="0"]')!.getAttribute('d')!.split('A')[1].split(',')[4];
    const inEnglish = firstArcSweep(renderChart().container);
    const { container } = render(
      <IntlProvider locale="ar" onError={() => {}}>
        <QueryClientProvider client={new QueryClient()}>
          <Sunburst section={section} statuses={statuses} diameter={320} showTaxonomyName={false} />
        </QueryClientProvider>
      </IntlProvider>,
    );
    expect(firstArcSweep(container)).toBe(inEnglish === '1' ? '0' : '1');
  });

  it('sizes the wrapper to the diameter', () => {
    const { container } = renderChart(280);
    expect(container.querySelector('.competency-sunburst')).toHaveStyle({ width: '280px', height: '280px' });
  });

  it('has nothing focusable, linked, labelled, or titled inside', () => {
    const { container } = renderChart();
    const wrapper = container.querySelector('.competency-sunburst') as HTMLElement;
    expect(wrapper.querySelector('[tabindex], a, button')).toBeNull();
    container.querySelectorAll('path').forEach(path => {
      expect(path).not.toHaveAttribute('aria-label');
      expect(path.querySelector('title')).toBeNull();
    });
  });
});
