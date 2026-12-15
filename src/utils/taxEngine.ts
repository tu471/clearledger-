export type FilingStatus = 'single' | 'married_jointly';
export type IncomePeriod = 'annual' | 'monthly';

export interface USStateTaxInfo {
  code: string;
  name: string;
  rate: number; // Percentage, e.g. 9.3 means 9.3%
  note?: string;
}

export const US_STATES: USStateTaxInfo[] = [
  { code: 'CA', name: 'California', rate: 9.3, note: 'Est. effective bracket' },
  { code: 'NY', name: 'New York', rate: 6.5, note: 'Est. state bracket' },
  { code: 'TX', name: 'Texas', rate: 0, note: 'No state income tax' },
  { code: 'FL', name: 'Florida', rate: 0, note: 'No state income tax' },
  { code: 'WA', name: 'Washington', rate: 0, note: 'No state income tax' },
  { code: 'IL', name: 'Illinois', rate: 4.95, note: 'Flat state tax' },
  { code: 'MA', name: 'Massachusetts', rate: 5.0, note: 'Flat state tax' },
  { code: 'CO', name: 'Colorado', rate: 4.4, note: 'Flat state tax' },
  { code: 'GA', name: 'Georgia', rate: 5.39, note: 'Flat state tax' },
  { code: 'NC', name: 'North Carolina', rate: 4.5, note: 'Flat state tax' },
  { code: 'NJ', name: 'New Jersey', rate: 6.37, note: 'Est. state bracket' },
  { code: 'PA', name: 'Pennsylvania', rate: 3.07, note: 'Flat state tax' },
  { code: 'VA', name: 'Virginia', rate: 5.75, note: 'Top bracket est.' },
  { code: 'AZ', name: 'Arizona', rate: 2.5, note: 'Flat state tax' },
  { code: 'TN', name: 'Tennessee', rate: 0, note: 'No state income tax' },
  { code: 'NV', name: 'Nevada', rate: 0, note: 'No state income tax' },
];

export interface TaxBreakdown {
  annualGross: number;
  annualExpenses: number;
  netProfit: number;
  seTaxableBase: number;
  selfEmploymentTax: number;
  halfSeDeduction: number;
  standardDeduction: number;
  qbiDeduction: number;
  federalTaxableIncome: number;
  federalIncomeTax: number;
  stateIncomeTax: number;
  stateRate: number;
  totalTaxSetAside: number;
  monthlySetAside: number;
  quarterlyEstimatedPayment: number;
  safeToSpendAnnual: number;
  safeToSpendMonthly: number;
  effectiveTaxRateOfGross: number;
  effectiveTaxRateOfNet: number;
}

interface Bracket {
  upTo: number;
  rate: number;
}

// 2026 Federal Income Tax Brackets (IRS Rev. Proc. inflation-adjusted structure)
const FEDERAL_BRACKETS_SINGLE: Bracket[] = [
  { upTo: 12150, rate: 0.10 },
  { upTo: 49450, rate: 0.12 },
  { upTo: 105400, rate: 0.22 },
  { upTo: 201250, rate: 0.24 },
  { upTo: 255600, rate: 0.32 },
  { upTo: 639200, rate: 0.35 },
  { upTo: Infinity, rate: 0.37 },
];

const FEDERAL_BRACKETS_MFJ: Bracket[] = [
  { upTo: 24300, rate: 0.10 },
  { upTo: 98900, rate: 0.12 },
  { upTo: 210800, rate: 0.22 },
  { upTo: 402500, rate: 0.24 },
  { upTo: 511200, rate: 0.32 },
  { upTo: 766000, rate: 0.35 },
  { upTo: Infinity, rate: 0.37 },
];

const STANDARD_DEDUCTION: Record<FilingStatus, number> = {
  single: 15750,
  married_jointly: 31500,
};

// 2026 Social Security wage base estimate
const SOCIAL_SECURITY_WAGE_BASE = 184500;

function computeProgressiveTax(taxableIncome: number, brackets: Bracket[]): number {
  if (taxableIncome <= 0) return 0;
  let tax = 0;
  let previousLimit = 0;

  for (const bracket of brackets) {
    if (taxableIncome <= previousLimit) break;
    const taxableInBracket = Math.min(taxableIncome, bracket.upTo) - previousLimit;
    tax += taxableInBracket * bracket.rate;
    previousLimit = bracket.upTo;
  }

  return tax;
}

export function calculate1099Taxes(params: {
  annualGross: number;
  annualExpenses: number;
  stateCode: string;
  filingStatus: FilingStatus;
  applyQbiDeduction?: boolean;
}): TaxBreakdown {
  const annualGross = Math.max(0, params.annualGross);
  const annualExpenses = Math.max(0, Math.min(params.annualExpenses, annualGross));
  const netProfit = Math.max(0, annualGross - annualExpenses);

  // 1. Self-Employment Tax: 15.3% on 92.35% of net profit (12.4% SS up to wage base + 2.9% Medicare)
  const seTaxableBase = netProfit * 0.9235;
  const socialSecurityTax = Math.min(seTaxableBase, SOCIAL_SECURITY_WAGE_BASE) * 0.124;
  const medicareTax = seTaxableBase * 0.029;
  const additionalMedicareThreshold = params.filingStatus === 'married_jointly' ? 250000 : 200000;
  const additionalMedicareTax = Math.max(0, seTaxableBase - additionalMedicareThreshold) * 0.009;
  const selfEmploymentTax = socialSecurityTax + medicareTax + additionalMedicareTax;

  // 2. Federal Income Tax (Standard deduction + 1/2 SE tax deduction + optional QBI + progressive brackets)
  const halfSeDeduction = selfEmploymentTax * 0.5;
  const standardDeduction = STANDARD_DEDUCTION[params.filingStatus];
  const agi = Math.max(0, netProfit - halfSeDeduction);
  const preQbiTaxable = Math.max(0, agi - standardDeduction);
  const qbiDeduction = params.applyQbiDeduction ? Math.min(agi * 0.2, preQbiTaxable * 0.2) : 0;
  const federalTaxableIncome = Math.max(0, preQbiTaxable - qbiDeduction);

  const brackets =
    params.filingStatus === 'married_jointly' ? FEDERAL_BRACKETS_MFJ : FEDERAL_BRACKETS_SINGLE;
  const federalIncomeTax = computeProgressiveTax(federalTaxableIncome, brackets);

  // 3. State Income Tax
  const stateInfo = US_STATES.find((s) => s.code === params.stateCode) ?? US_STATES[0];
  const stateIncomeTax = agi * (stateInfo.rate / 100);

  const totalTaxSetAside = selfEmploymentTax + federalIncomeTax + stateIncomeTax;
  const safeToSpendAnnual = Math.max(0, netProfit - totalTaxSetAside);

  return {
    annualGross,
    annualExpenses,
    netProfit,
    seTaxableBase,
    selfEmploymentTax,
    halfSeDeduction,
    standardDeduction,
    qbiDeduction,
    federalTaxableIncome,
    federalIncomeTax,
    stateIncomeTax,
    stateRate: stateInfo.rate,
    totalTaxSetAside,
    monthlySetAside: totalTaxSetAside / 12,
    quarterlyEstimatedPayment: totalTaxSetAside / 4,
    safeToSpendAnnual,
    safeToSpendMonthly: safeToSpendAnnual / 12,
    effectiveTaxRateOfGross: annualGross > 0 ? (totalTaxSetAside / annualGross) * 100 : 0,
    effectiveTaxRateOfNet: netProfit > 0 ? (totalTaxSetAside / netProfit) * 100 : 0,
  };
}

export function formatUSD(amount: number, showCents = false): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(amount);
}

export function getNextIrsQuarterlyDeadline(): { quarter: string; date: string } {
  const now = new Date();
  const year = now.getFullYear();
  const deadlines = [
    { quarter: 'Q4', dateObj: new Date(year, 0, 15), date: `Jan 15, ${year}` },
    { quarter: 'Q1', dateObj: new Date(year, 3, 15), date: `Apr 15, ${year}` },
    { quarter: 'Q2', dateObj: new Date(year, 5, 15), date: `Jun 15, ${year}` },
    { quarter: 'Q3', dateObj: new Date(year, 8, 15), date: `Sep 15, ${year}` },
    { quarter: 'Q4', dateObj: new Date(year + 1, 0, 15), date: `Jan 15, ${year + 1}` },
  ];

  const upcoming = deadlines.find((d) => d.dateObj >= now);
  return upcoming
    ? { quarter: upcoming.quarter, date: upcoming.date }
    : { quarter: 'Q1', date: `Apr 15, ${year + 1}` };
}
