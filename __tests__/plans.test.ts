import fallback from '../src/content/fallback.json';
import {
  outsideLines,
  planSpecs,
  priceFor,
} from '../src/features/customer/PlansScreen';
import type {Content, PlanTier} from '../src/types/models';

const plans = (fallback as unknown as Content).plans;

describe('plan numbers from Schedule A', () => {
  it('reads each plan as rows, singular and plural', () => {
    const essential = plans.tiers.find((t) => t.id === 'essential')!;
    expect(planSpecs(essential)).toEqual([
      ['Seasonal visits a year', '2, up to 2 hr each'],
      ['Repair visits a year', '2, up to 1.5 hr each'],
      ['Emergency response', '24 hours target'],
      ['Off work outside the plan', '10%'],
    ]);
    const premier = plans.tiers.find((t) => t.id === 'premier')!;
    expect(planSpecs(premier)[0]).toEqual(['Seasonal visits a year', '4, up to 2.5 hr each']);
    expect(planSpecs(premier)[2]).toEqual(['Emergency response', 'Same day']);
    expect(planSpecs({...premier, emergencyResponseText: null, emergencyResponseHours: 1})[2]).toEqual([
      'Emergency response',
      '1 hour target',
    ]);
    expect(planSpecs({...premier, maintenanceHoursPerVisit: null})[0]).toEqual(['Seasonal visits a year', '4']);
  });

  it('hides a number left blank and copes with older content', () => {
    const tier: PlanTier = {
      id: 'x',
      name: 'X',
      blurb: '',
      priceMonthly: 10,
      visitsPerYear: 3,
      laborHoursPerVisit: null,
      features: [],
      available: true,
    };
    expect(planSpecs(tier)).toEqual([]);
  });

  it('lists the rates for work outside the plan', () => {
    expect(outsideLines(plans)).toEqual([
      '$125 an hour of labor, less your plan discount',
      'Parts and materials at cost plus 2.5%',
      '$80 for an after-hours or emergency visit',
      '$25 trip fee for a missed visit',
    ]);
    expect(outsideLines({...plans, outsideWork: undefined})).toEqual([]);
  });
});

describe('monthly and yearly prices', () => {
  it('shows the yearly price only where the plan has one', () => {
    const essential = plans.tiers.find((t) => t.id === 'essential')!;
    expect(priceFor(essential, 'month')).toBe(75);
    expect(priceFor(essential, 'year')).toBe(900);
    expect(priceFor({...essential, priceAnnual: null}, 'year')).toBeNull();
    expect(priceFor({...essential, priceAnnual: undefined}, 'year')).toBeNull();
  });
});
