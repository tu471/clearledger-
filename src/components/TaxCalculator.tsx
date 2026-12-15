import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Info,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  calculate1099Taxes,
  FilingStatus,
  formatUSD,
  getNextIrsQuarterlyDeadline,
  IncomePeriod,
  US_STATES,
} from '../utils/taxEngine';
import { TaxVaultGlassCard } from './GoldVaultCard';

interface TaxCalculatorProps {
  freelancerName: string;
  annualGross: number;
  setAnnualGross: (val: number) => void;
  annualExpenses: number;
  setAnnualExpenses: (val: number) => void;
  stateCode: string;
  setStateCode: (code: string) => void;
  filingStatus: FilingStatus;
  setFilingStatus: (status: FilingStatus) => void;
  onCreateInvoiceForIncome: (monthlyGross: number) => void;
}

export const TaxCalculator: React.FC<TaxCalculatorProps> = ({
  freelancerName,
  annualGross,
  setAnnualGross,
  annualExpenses,
  setAnnualExpenses,
  stateCode,
  setStateCode,
  filingStatus,
  setFilingStatus,
  onCreateInvoiceForIncome,
}) => {
  const [period, setPeriod] = useState<IncomePeriod>('annual');
  const [includeQbi, setIncludeQbi] = useState<boolean>(false);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  const breakdown = useMemo(
    () =>
      calculate1099Taxes({
        annualGross,
        annualExpenses,
        stateCode,
        filingStatus,
        applyQbiDeduction: includeQbi,
      }),
    [annualGross, annualExpenses, stateCode, filingStatus, includeQbi]
  );

  const selectedState = useMemo(
    () => US_STATES.find((s) => s.code === stateCode) ?? US_STATES[0],
    [stateCode]
  );

  const nextDeadline = useMemo(() => getNextIrsQuarterlyDeadline(), []);

  const displayGross = period === 'annual' ? Math.round(annualGross) : Math.round(annualGross / 12);
  const sliderMin = period === 'annual' ? 12000 : 1000;
  const sliderMax = period === 'annual' ? 350000 : 30000;
  const sliderStep = period === 'annual' ? 1000 : 100;
  const sliderProgress = Math.min(
    100,
    Math.max(0, ((displayGross - sliderMin) / (sliderMax - sliderMin)) * 100)
  );

  const handleGrossChange = (rawVal: number) => {
    const clean = Number.isFinite(rawVal) ? Math.max(0, rawVal) : 0;
    if (period === 'annual') {
      setAnnualGross(clean);
    } else {
      setAnnualGross(clean * 12);
    }
  };

  const displayExpenses =
    period === 'annual' ? Math.round(annualExpenses) : Math.round(annualExpenses / 12);

  const handleExpensesChange = (rawVal: number) => {
    const clean = Number.isFinite(rawVal) ? Math.max(0, rawVal) : 0;
    if (period === 'annual') {
      setAnnualExpenses(clean);
    } else {
      setAnnualExpenses(clean * 12);
    }
  };

  const safeGrossDenominator = Math.max(annualGross, 1);
  const pctExpenses = (breakdown.annualExpenses / safeGrossDenominator) * 100;
  const pctSeTax = (breakdown.selfEmploymentTax / safeGrossDenominator) * 100;
  const pctFedTax = (breakdown.federalIncomeTax / safeGrossDenominator) * 100;
  const pctStateTax = (breakdown.stateIncomeTax / safeGrossDenominator) * 100;
  const pctTakeHome = Math.max(
    0,
    100 - pctExpenses - pctSeTax - pctFedTax - pctStateTax
  );

  const addQuickDeduction = (annualAmount: number) => {
    setAnnualExpenses(Math.min(annualGross, annualExpenses + annualAmount));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Panel: Transparent Frosted Glass Income & State Card */}
      <section className="lg:col-span-5 silk-glass-card rounded-2xl p-6 sm:p-7 space-y-6 relative overflow-hidden">
        {/* Specular Rim Glints */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] left-12 w-28 h-[2px] rim-glint-top"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[1px] right-10 w-24 h-[2px] rim-glint-top"
        />

        {/* Card Header */}
        <div className="flex items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-[#FDE047]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#F8FAFC]">Income &amp; State</h2>
          </div>

          {/* Annual / Monthly Gold Pill Toggle */}
          <div
            className="inline-flex items-center p-1 rounded-xl bg-black/55 border border-amber-400/30 backdrop-blur-md"
            role="group"
            aria-label="Income period toggle"
          >
            <button
              type="button"
              onClick={() => setPeriod('annual')}
              className={`px-3.5 py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                period === 'annual'
                  ? 'bg-gradient-to-b from-[#EAB308]/30 to-[#78350F]/30 border border-amber-400/70 text-[#FDE047] shadow-[0_0_16px_rgba(234,179,8,0.28)]'
                  : 'text-[#9CA3AF] hover:text-[#F8FAFC] border border-transparent'
              }`}
            >
              Annual
            </button>
            <button
              type="button"
              onClick={() => setPeriod('monthly')}
              className={`px-3.5 py-1 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                period === 'monthly'
                  ? 'bg-gradient-to-b from-[#EAB308]/30 to-[#78350F]/30 border border-amber-400/70 text-[#FDE047] shadow-[0_0_16px_rgba(234,179,8,0.28)]'
                  : 'text-[#9CA3AF] hover:text-[#F8FAFC] border border-transparent'
              }`}
            >
              Monthly
            </button>
          </div>
        </div>

        {/* Gross Freelance Income */}
        <div className="space-y-3 relative z-10">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="gross-income-input" className="text-[13px] font-medium text-[#F8FAFC]">
              Gross Freelance Income ({period === 'annual' ? 'Annual' : 'Monthly'})
            </label>
            <span className="text-xs text-[#9CA3AF] tabular-nums font-medium">
              {period === 'annual'
                ? `${formatUSD(annualGross / 12)}/mo`
                : `${formatUSD(annualGross)}/yr`}
            </span>
          </div>

          <div className="silk-glass-input rounded-xl flex items-center px-3.5 py-2.5 gap-2">
            <span className="text-slate-300/75 text-sm font-medium">$</span>
            <input
              id="gross-income-input"
              type="number"
              min={0}
              step={period === 'annual' ? 500 : 100}
              value={displayGross}
              onChange={(e) => handleGrossChange(Number(e.target.value))}
              className="bg-transparent w-full text-base font-medium text-white tabular-nums focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setPeriod((prev) => (prev === 'annual' ? 'monthly' : 'annual'))}
              className="inline-flex items-center gap-1 text-xs text-slate-200/80 hover:text-[#FDE68A] font-medium whitespace-nowrap shrink-0 cursor-pointer"
              title="Switch Annual / Monthly"
            >
              <span>USD/{period === 'annual' ? 'yr' : 'mo'}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
            </button>
          </div>

          <div className="pt-1.5">
            <input
              type="range"
              aria-label="Gross freelance income slider"
              min={sliderMin}
              max={sliderMax}
              step={sliderStep}
              value={Math.min(sliderMax, Math.max(sliderMin, displayGross))}
              onChange={(e) => handleGrossChange(Number(e.target.value))}
              className="clearledger-slider w-full"
              style={{
                background: `linear-gradient(to right, #D49A3A 0%, #FDE68A ${sliderProgress}%, rgba(255,255,255,0.12) ${sliderProgress}%, rgba(255,255,255,0.12) 100%)`,
              }}
            />
            <div className="mt-2.5 pt-2 border-t border-white/[0.12] flex justify-between text-[11px] text-slate-200/80 tabular-nums relative">
              <span className="relative before:content-[''] before:absolute before:-top-[11px] before:left-0 before:w-px before:h-1.5 before:bg-white/30">
                {formatUSD(sliderMin)}
              </span>
              <span className="relative before:content-[''] before:absolute before:-top-[11px] before:left-1/2 before:w-px before:h-1.5 before:bg-white/30">
                {formatUSD(Math.round((sliderMin + sliderMax) / 2))}
              </span>
              <span className="relative before:content-[''] before:absolute before:-top-[11px] before:right-0 before:w-px before:h-1.5 before:bg-white/30">
                {formatUSD(sliderMax)}+
              </span>
            </div>
          </div>
        </div>

        {/* US State of Residence */}
        <div className="space-y-2.5 relative z-10">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="state-selector" className="text-[13px] font-medium text-[#F8FAFC]">
              US State of Residence
            </label>
            <span className="text-xs text-[#9CA3AF] tabular-nums">
              {selectedState.rate}% est. rate
            </span>
          </div>
          <div className="relative">
            <select
              id="state-selector"
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
              className="silk-glass-input w-full px-4 py-3 pr-10 rounded-xl text-sm font-medium appearance-none cursor-pointer"
            >
              {US_STATES.map((state) => (
                <option key={state.code} value={state.code} className="bg-[#0B0F10] text-slate-100">
                  {state.name} ({state.rate}%{state.rate === 0 ? ' — No State Tax' : ''})
                </option>
              ))}
            </select>
            <ChevronRight
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300/75"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Accordion Trigger */}
        <div className="space-y-2.5 relative z-10">
          <button
            type="button"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((prev) => !prev)}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-gradient-to-r from-black/55 via-[#17150E]/65 to-black/55 hover:from-[#1A160E]/80 hover:to-[#0F1B17]/75 border border-[#E5B85B]/35 hover:border-[#E5B85B]/55 text-[13px] font-medium text-slate-100 transition-all cursor-pointer backdrop-blur-md shadow-[inset_0_1px_0_rgba(254,243,199,0.16)]"
          >
            <span className="inline-flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[#E5B85B] shrink-0" aria-hidden="true" />
              <span>
                {showAdvanced
                  ? 'Hide Tax Write-Offs & Breakdown'
                  : 'Show Tax Write-Offs & Breakdown'}
              </span>
            </span>
            {showAdvanced ? (
              <ChevronUp className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
            )}
          </button>

          {!showAdvanced && (
            <p className="text-[11px] text-slate-300/75 leading-relaxed">
              Includes <span className="font-semibold text-white tabular-nums">{formatUSD(annualExpenses)}</span> business write-offs ·{' '}
              {filingStatus === 'single' ? 'Single' : 'Married Filing Jointly'} · Next IRS due{' '}
              <span className="font-semibold text-white tabular-nums">{nextDeadline.date}</span>
            </p>
          )}
        </div>

        {/* Expanded Write-Offs & Toggles */}
        {showAdvanced && (
          <div className="space-y-5 pt-3 border-t border-[#E5B85B]/20 relative z-10">
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="expenses-input" className="text-[13px] font-medium text-slate-200/90">
                  Business Expenses / Deductions
                </label>
                <span className="text-xs text-slate-300/75 font-mono tabular-nums">
                  {period === 'annual'
                    ? `${formatUSD(annualExpenses / 12)}/mo`
                    : `${formatUSD(annualExpenses)}/yr`}
                </span>
              </div>

              <div className="silk-glass-input rounded-xl flex items-center px-3.5 py-2 gap-2">
                <span className="text-slate-300/75 text-sm font-medium">$</span>
                <input
                  id="expenses-input"
                  type="number"
                  min={0}
                  step={period === 'annual' ? 250 : 50}
                  value={displayExpenses}
                  onChange={(e) => handleExpensesChange(Number(e.target.value))}
                  className="bg-transparent w-full text-sm font-medium text-white font-mono tabular-nums focus:outline-none"
                />
                <span className="text-xs text-slate-300/75 whitespace-nowrap">
                  USD/{period === 'annual' ? 'yr' : 'mo'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => addQuickDeduction(1200)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-[#E5B85B]/15 border border-[#E5B85B]/25 rounded-md transition-colors cursor-pointer"
                >
                  + $1,200 Software
                </button>
                <button
                  type="button"
                  onClick={() => addQuickDeduction(3000)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-[#E5B85B]/15 border border-[#E5B85B]/25 rounded-md transition-colors cursor-pointer"
                >
                  + $3,000 Home Office
                </button>
                <button
                  type="button"
                  onClick={() => setAnnualExpenses(0)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-[13px] font-medium text-slate-200/90">
                Federal Filing Status
              </span>
              <div
                className="grid grid-cols-2 gap-1.5 p-1 bg-black/45 border border-[#E5B85B]/25 rounded-xl"
                role="group"
                aria-label="Federal filing status"
              >
                <button
                  type="button"
                  onClick={() => setFilingStatus('single')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                    filingStatus === 'single'
                      ? 'bg-gradient-to-b from-[#D99B26]/35 to-[#6B4A12]/35 border border-[#E5B85B]/60 text-[#FDE68A]'
                      : 'text-slate-300/80 hover:text-white border border-transparent'
                  }`}
                >
                  Single
                </button>
                <button
                  type="button"
                  onClick={() => setFilingStatus('married_jointly')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                    filingStatus === 'married_jointly'
                      ? 'bg-gradient-to-b from-[#D99B26]/35 to-[#6B4A12]/35 border border-[#E5B85B]/60 text-[#FDE68A]'
                      : 'text-slate-300/80 hover:text-white border border-transparent'
                  }`}
                >
                  Married Filing Jointly
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E5B85B]/20 flex items-start justify-between gap-3">
              <div>
                <label htmlFor="qbi-toggle" className="text-xs font-semibold text-slate-100 cursor-pointer">
                  Apply 20% QBI Deduction (Sec. 199A)
                </label>
                <p className="text-xs text-slate-300/75 mt-0.5">
                  Most US sole proprietors qualify to deduct 20% of qualified business income.
                </p>
              </div>
              <input
                id="qbi-toggle"
                type="checkbox"
                checked={includeQbi}
                onChange={(e) => setIncludeQbi(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#E5B85B]/40 bg-black/50 accent-[#E5B85B] cursor-pointer"
              />
            </div>

            <div className="pt-2 border-t border-[#E5B85B]/20 flex items-center justify-between text-xs text-slate-300/80">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#5EE6AF]" aria-hidden="true" />
                Next IRS 1040-ES Due ({nextDeadline.quarter})
              </span>
              <span className="font-mono font-medium text-slate-100 tabular-nums">
                {nextDeadline.date}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Right Panel: Tax Vault VIP Card + Safe-to-Spend Bar (+ Expandable Breakdown) */}
      <section className="lg:col-span-7 space-y-5">
        <TaxVaultGlassCard
          freelancerName={freelancerName}
          totalTaxSetAside={breakdown.totalTaxSetAside}
          monthlySetAside={breakdown.monthlySetAside}
          quarterlyEstimatedPayment={breakdown.quarterlyEstimatedPayment}
          effectiveTaxRateOfGross={breakdown.effectiveTaxRateOfGross}
          effectiveTaxRateOfNet={breakdown.effectiveTaxRateOfNet}
          nextDeadlineDate={nextDeadline.date}
          nextDeadlineQuarter={nextDeadline.quarter}
        />

        {/* Bottom Right Bar: Transparent Emerald Glass Safe-to-Spend Take-Home Pay */}
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          aria-expanded={showAdvanced}
          className="w-full text-left silk-glass-emerald rounded-2xl px-6 py-4 sm:py-5 flex items-center justify-between gap-4 relative overflow-hidden cursor-pointer group transition-all hover:border-emerald-300/60"
        >
          {/* Flowing Emerald Silk Accent inside Bar */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-96 h-full opacity-90"
            viewBox="0 0 380 88"
            preserveAspectRatio="none"
            fill="none"
          >
            <defs>
              <filter id="safeSpendSilk" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="10" />
              </filter>
              <linearGradient id="safeSpendGrad" x1="80" y1="88" x2="380" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0" />
                <stop offset="55%" stopColor="#10B981" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#A7F3D0" stopOpacity="0.28" />
              </linearGradient>
            </defs>
            <g filter="url(#safeSpendSilk)">
              <path d="M40 90 C 150 55, 240 22, 390 10" stroke="url(#safeSpendGrad)" strokeWidth="38" />
            </g>
            <path d="M90 88 C 190 52, 275 24, 385 16" stroke="#A7F3D0" strokeOpacity="0.22" strokeWidth="1.5" />
          </svg>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-[1px] right-16 w-32 h-[2px] rim-glint-top"
          />

          <div className="relative z-10 flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-[#5EE6AF]/45 flex items-center justify-center shrink-0 backdrop-blur-md shadow-[0_0_16px_rgba(16,185,129,0.24)]">
              <ShieldCheck className="w-5 h-5 text-[#5EE6AF]" aria-hidden="true" />
            </div>
            <span className="text-sm sm:text-base font-medium text-[#F8FAFC] truncate">
              Safe-to-Spend Take-Home Pay
            </span>
          </div>

          <div className="relative z-10 flex items-center gap-2.5 shrink-0">
            <span className="text-2xl sm:text-3xl font-semibold tabular-nums silk-emerald-text">
              {formatUSD(breakdown.safeToSpendAnnual)}
            </span>
            <ChevronRight
              className={`w-4 h-4 text-emerald-200/80 transition-transform duration-200 ${
                showAdvanced ? 'rotate-90' : 'group-hover:translate-x-0.5'
              }`}
              aria-hidden="true"
            />
          </div>
        </button>

        {/* Expandable Breakdown + Create Invoice Action */}
        {showAdvanced && (
          <div className="silk-glass-card rounded-2xl p-6 sm:p-7 space-y-6">
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial text-xl font-semibold text-slate-100">
                  Gross Income Allocation{' '}
                  <span className="font-mono text-base text-[#E5B85B] tabular-nums">
                    ({formatUSD(annualGross)}/yr)
                  </span>
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-300/75">
                  100% accounted
                </span>
              </div>

              <div
                className="w-full h-3 bg-black/50 rounded-full overflow-hidden flex ring-1 ring-[#E5B85B]/25"
                role="img"
                aria-label="Income breakdown stacked progress bar"
              >
                {pctExpenses > 0 && (
                  <div
                    style={{ width: `${pctExpenses}%` }}
                    className="bg-slate-400/75 h-full transition-all duration-200"
                    title={`Expenses: ${pctExpenses.toFixed(1)}%`}
                  />
                )}
                {pctSeTax > 0 && (
                  <div
                    style={{ width: `${pctSeTax}%` }}
                    className="bg-[#E5B85B] h-full transition-all duration-200"
                    title={`Self-Employment Tax: ${pctSeTax.toFixed(1)}%`}
                  />
                )}
                {pctFedTax > 0 && (
                  <div
                    style={{ width: `${pctFedTax}%` }}
                    className="bg-slate-200/85 h-full transition-all duration-200"
                    title={`Federal Income Tax: ${pctFedTax.toFixed(1)}%`}
                  />
                )}
                {pctStateTax > 0 && (
                  <div
                    style={{ width: `${pctStateTax}%` }}
                    className="bg-[#38BDF8] h-full transition-all duration-200"
                    title={`State Tax: ${pctStateTax.toFixed(1)}%`}
                  />
                )}
                {pctTakeHome > 0 && (
                  <div
                    style={{ width: `${pctTakeHome}%` }}
                    className="bg-[#10B981] h-full transition-all duration-200"
                    title={`Safe-to-Spend Take-Home: ${pctTakeHome.toFixed(1)}%`}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300/80 pt-0.5">
                <div className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#10B981] shrink-0" />
                  <span>Take-Home ({pctTakeHome.toFixed(1)}%)</span>
                </div>
                <div className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#E5B85B] shrink-0" />
                  <span>SE Tax ({pctSeTax.toFixed(1)}%)</span>
                </div>
                <div className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 shrink-0" />
                  <span>Federal ({pctFedTax.toFixed(1)}%)</span>
                </div>
                <div className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#38BDF8] shrink-0" />
                  <span>State ({pctStateTax.toFixed(1)}%)</span>
                </div>
                <div className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 shrink-0" />
                  <span>Expenses ({pctExpenses.toFixed(1)}%)</span>
                </div>
              </div>
            </div>

            <div className="space-y-0">
              <div className="glass-divider" />
              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-100">1. Net Taxable Profit</div>
                  <div className="text-xs text-slate-300/75 mt-0.5">
                    Gross ({formatUSD(breakdown.annualGross)}) minus expenses ({formatUSD(breakdown.annualExpenses)})
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-semibold font-mono text-white tabular-nums">
                    {formatUSD(breakdown.netProfit)}
                  </div>
                  <div className="text-xs font-mono text-slate-300/75 tabular-nums">
                    {formatUSD(breakdown.netProfit / 12)}/mo
                  </div>
                </div>
              </div>

              <div className="glass-divider" />
              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-100">2. Self-Employment Tax</div>
                  <div className="text-xs text-slate-300/75 mt-0.5">
                    15.3% on 92.35% of net profit ({formatUSD(breakdown.seTaxableBase)})
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-semibold font-mono text-[#E5B85B] tabular-nums">
                    −{formatUSD(breakdown.selfEmploymentTax)}
                  </div>
                  <div className="text-xs font-mono text-slate-300/75 tabular-nums">
                    {formatUSD(breakdown.selfEmploymentTax / 12)}/mo
                  </div>
                </div>
              </div>

              <div className="glass-divider" />
              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-100">3. Estimated Federal Income Tax</div>
                  <div className="text-xs text-slate-300/75 mt-0.5">
                    After {formatUSD(breakdown.standardDeduction)} standard deduction &amp;{' '}
                    {formatUSD(breakdown.halfSeDeduction)} (½ SE tax)
                    {includeQbi ? ` + ${formatUSD(breakdown.qbiDeduction)} QBI` : ''}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-semibold font-mono text-slate-100 tabular-nums">
                    −{formatUSD(breakdown.federalIncomeTax)}
                  </div>
                  <div className="text-xs font-mono text-slate-300/75 tabular-nums">
                    {formatUSD(breakdown.federalIncomeTax / 12)}/mo
                  </div>
                </div>
              </div>

              <div className="glass-divider" />
              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-100">
                    4. Estimated State Income Tax ({selectedState.name})
                  </div>
                  <div className="text-xs text-slate-300/75 mt-0.5">
                    {selectedState.rate === 0
                      ? `${selectedState.name} has 0% state income tax`
                      : `${selectedState.rate}% estimated state rate`}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-semibold font-mono text-sky-300 tabular-nums">
                    {breakdown.stateIncomeTax > 0 ? `−${formatUSD(breakdown.stateIncomeTax)}` : '$0'}
                  </div>
                  <div className="text-xs font-mono text-slate-300/75 tabular-nums">
                    {formatUSD(breakdown.stateIncomeTax / 12)}/mo
                  </div>
                </div>
              </div>

              <div className="glass-divider" />
              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-100">
                    5. Safe-to-Spend Take-Home Pay
                  </div>
                  <div className="text-xs text-slate-300/75 mt-0.5">
                    Clean personal income after all taxes &amp; expenses
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-semibold font-mono text-[#5EE6AF] tabular-nums">
                    {formatUSD(breakdown.safeToSpendAnnual)}
                  </div>
                  <div className="text-xs font-mono text-emerald-200/80 tabular-nums">
                    {formatUSD(breakdown.safeToSpendMonthly)}/mo
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 text-xs text-slate-300/75">
              <Info className="w-3.5 h-3.5 text-[#E5B85B]/70 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Estimates reflect 2026 IRS Schedule SE &amp; progressive federal brackets for planning purposes. Consult a CPA for final tax filing.
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                onCreateInvoiceForIncome(
                  period === 'monthly' ? displayGross : Math.round(annualGross / 12)
                )
              }
              className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-[#12352C]/90 via-[#153D31]/90 to-[#242014]/90 hover:from-[#164236] hover:to-[#2D2718] border border-[#E5B85B]/45 text-white font-semibold text-sm rounded-xl transition-all cursor-pointer shadow-[0_10px_28px_rgba(0,0,0,0.55)]"
            >
              <span>Create Client Invoice for This Income</span>
              <ArrowRight className="w-4 h-4 text-[#E5B85B]" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
