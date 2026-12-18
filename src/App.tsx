import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Crown,
  FileText,
  Sparkles,
  Zap,
} from 'lucide-react';
import { TaxCalculator } from './components/TaxCalculator';
import { InvoiceGenerator } from './components/InvoiceGenerator';
import { ProUpgradeModal } from './components/ProUpgradeModal';
import { FilingStatus } from './utils/taxEngine';
import { parseSmartFillInput } from './utils/smartFillParser';
import {
  DeductionItem,
  getDefaultInvoiceData,
  InvoiceData,
  MAX_FREE_PRO_PDFS,
  ProCustomizationState,
} from './types/invoice';

type WorkspaceTab = 'calculator' | 'invoice';

const STORAGE_KEY = 'clearledger_workspace_v2';
const PRO_DOWNLOADS_KEY = 'proDownloadsUsed';
const OWNER_PRO_KEY = 'clearledger_owner_vip';
const QUICK_FILL_EXAMPLE =
  'Brand Identity & Webflow Site for Studio Nova, $14,500 in New York';

const ClearLedgerDiamondEmblem: React.FC = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className="shrink-0 drop-shadow-[0_0_8px_rgba(245,158,11,0.55)]"
  >
    <path
      d="M14 2L24 14L14 26L4 14L14 2Z"
      fill="url(#logoGoldGrad)"
      fillOpacity="0.24"
      stroke="#F59E0B"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path
      d="M14 2V26M4 14H24M14 2L9 14L14 26M14 2L19 14L14 26"
      stroke="#FDE047"
      strokeOpacity="0.7"
      strokeWidth="0.9"
    />
    <defs>
      <linearGradient id="logoGoldGrad" x1="4" y1="2" x2="24" y2="26" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FEF9C3" />
        <stop offset="1" stopColor="#D97706" />
      </linearGradient>
    </defs>
  </svg>
);

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('calculator');
  const [annualGross, setAnnualGross] = useState<number>(85000);
  const [deductions, setDeductions] = useState<DeductionItem[]>([]);
  const [stateCode, setStateCode] = useState<string>('CA');
  const [filingStatus, setFilingStatus] = useState<FilingStatus>('single');
  const [invoice, setInvoice] = useState<InvoiceData>(() => getDefaultInvoiceData());
  const [proState, setProState] = useState<ProCustomizationState>({
    enabled: false,
    mode: 'trial',
    showLogoPlaceholder: true,
    customLogoUrl: null,
    accentColor: '#065F46',
    removeWatermark: true,
  });
  const [proDownloadsUsed, setProDownloadsUsed] = useState<number>(() => {
    try {
      const stored = window.localStorage.getItem(PRO_DOWNLOADS_KEY);
      const parsed = stored !== null ? parseInt(stored, 10) : 0;
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    } catch {
      return 0;
    }
  });
  const [isProModalOpen, setIsProModalOpen] = useState(false);

  const [smartQuery, setSmartQuery] = useState('');
  const [smartFeedback, setSmartFeedback] = useState<string | null>(null);
  const [invoiceSyncNotice, setInvoiceSyncNotice] = useState<string | null>(null);
  const [invoiceEditedManually, setInvoiceEditedManually] = useState(false);

  // Hydrate saved draft from localStorage & check ?owner=true URL flag on mount
  useEffect(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const isOwnerUrl = searchParams.get('owner') === 'true';
      if (isOwnerUrl) {
        window.localStorage.setItem(OWNER_PRO_KEY, 'true');
      }
      const isOwnerVip = isOwnerUrl || window.localStorage.getItem(OWNER_PRO_KEY) === 'true';

      const storedDownloads = window.localStorage.getItem(PRO_DOWNLOADS_KEY);
      const parsedDownloads =
        storedDownloads !== null && Number.isFinite(parseInt(storedDownloads, 10))
          ? Math.max(0, parseInt(storedDownloads, 10))
          : 0;
      if (storedDownloads === null) {
        window.localStorage.setItem(PRO_DOWNLOADS_KEY, '0');
      }
      setProDownloadsUsed(parsedDownloads);

      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;

      if (parsed) {
        if (
          typeof parsed.annualGross === 'number' &&
          Number.isFinite(parsed.annualGross) &&
          parsed.annualGross > 0
        ) {
          setAnnualGross(parsed.annualGross);
        }
        if (Array.isArray(parsed.deductions)) {
          const validDeductions = parsed.deductions.filter(
            (d: unknown): d is DeductionItem =>
              Boolean(d) &&
              typeof (d as DeductionItem).id === 'string' &&
              typeof (d as DeductionItem).name === 'string' &&
              typeof (d as DeductionItem).amount === 'number' &&
              (d as DeductionItem).amount > 0
          );
          setDeductions(validDeductions);
        } else if (
          typeof parsed.annualExpenses === 'number' &&
          Number.isFinite(parsed.annualExpenses) &&
          parsed.annualExpenses > 0
        ) {
          setDeductions([
            {
              id: 'migrated-writeoff-1',
              name: 'Business Write-Offs',
              amount: Math.round(parsed.annualExpenses),
              category: 'Schedule C Business Expense',
            },
          ]);
        }
        if (typeof parsed.stateCode === 'string') setStateCode(parsed.stateCode);
        if (parsed.filingStatus === 'single' || parsed.filingStatus === 'married_jointly') {
          setFilingStatus(parsed.filingStatus);
        }
        if (parsed.invoice && Array.isArray(parsed.invoice.items)) {
          setInvoice({
            ...getDefaultInvoiceData(),
            ...parsed.invoice,
          });
        }
      }

      if (isOwnerVip) {
        setProState((prev) => ({
          ...prev,
          ...(parsed?.proState && typeof parsed.proState === 'object' ? parsed.proState : {}),
          enabled: true,
          mode: 'unlimited',
          showLogoPlaceholder: true,
          removeWatermark: true,
        }));
      } else if (parsed?.proState && typeof parsed.proState.enabled === 'boolean') {
        const mode: 'trial' | 'unlimited' =
          parsed.proState.mode === 'unlimited' ? 'unlimited' : 'trial';
        const shouldLockTrial = mode === 'trial' && parsedDownloads >= MAX_FREE_PRO_PDFS;
        setProState((prev) => ({
          ...prev,
          ...parsed.proState,
          mode,
          enabled: shouldLockTrial ? false : parsed.proState.enabled,
        }));
      }
    } catch {
      // Ignore malformed localStorage data
    }
  }, []);

  // Persist user edits locally
  useEffect(() => {
    try {
      const totalDeductions = deductions.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      window.localStorage.setItem(PRO_DOWNLOADS_KEY, String(proDownloadsUsed));
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          annualGross,
          annualExpenses: totalDeductions,
          deductions,
          stateCode,
          filingStatus,
          invoice,
          proState,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [annualGross, deductions, stateCode, filingStatus, invoice, proState, proDownloadsUsed]);

  const handleSmartAutoFill = (e: React.FormEvent) => {
    e.preventDefault();
    const input = smartQuery.trim();
    if (!input) return;

    const result = parseSmartFillInput(input);

    if (result.annualGross !== null) {
      setAnnualGross(result.annualGross);
    }
    if (result.stateCode) {
      setStateCode(result.stateCode);
    }

    if (
      result.invoiceAmount !== null ||
      result.clientName !== null ||
      result.projectDescription !== null ||
      result.stateName !== null
    ) {
      setInvoice((prev) => {
        const nextClientName = result.clientName ?? prev.clientName;
        const nextDescription =
          result.projectDescription ??
          prev.items[0]?.description ??
          'Independent Contractor Services';
        const nextRate = result.invoiceAmount ?? prev.items[0]?.rate ?? 0;

        return {
          ...prev,
          clientName: nextClientName,
          clientAddress: result.stateName
            ? `${result.stateName}, United States`
            : prev.clientAddress,
          items: [
            {
              id: `magic-${Date.now()}`,
              description: nextDescription,
              quantity: 1,
              rate: nextRate,
            },
          ],
        };
      });
      setInvoiceEditedManually(true);
      setInvoiceSyncNotice(null);
    }

    if (result.matchedFields.length > 0) {
      setSmartFeedback(
        `Applied to Tax Vault & Invoice: ${result.matchedFields.join(' · ')}`
      );
    } else {
      setSmartFeedback(
        `Try including an amount, client, or US state — e.g., "${QUICK_FILL_EXAMPLE}".`
      );
    }
  };

  const handleAnnualGrossChange = (nextAnnual: number) => {
    setAnnualGross(nextAnnual);
    setInvoiceEditedManually(false);
  };

  const handleCreateInvoiceForIncome = (monthlyGross: number) => {
    const safeMonthly = Math.max(0, Math.round(monthlyGross));
    setInvoice((prev) => ({
      ...prev,
      items: [
        {
          id: `retainer-${Date.now()}`,
          description: 'Monthly Independent Contractor Services Retainer',
          quantity: 1,
          rate: safeMonthly,
        },
      ],
    }));
    setInvoiceEditedManually(false);
    setInvoiceSyncNotice(
      `Synced monthly income ($${safeMonthly.toLocaleString('en-US')}) from Tax Estimator into Line Item #1 rate.`
    );
    setActiveTab('invoice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProPdfDownloaded = (): boolean => {
    const nextUsed = proDownloadsUsed + 1;
    setProDownloadsUsed(nextUsed);
    try {
      window.localStorage.setItem(PRO_DOWNLOADS_KEY, String(nextUsed));
    } catch {
      // Ignore storage quota errors
    }
    if (nextUsed >= MAX_FREE_PRO_PDFS && proState.mode !== 'unlimited') {
      setProState((prev) => ({ ...prev, enabled: false }));
      return true;
    }
    return false;
  };

  const handleAddDeductions = (
    incoming: Array<{ name: string; amount: number; category: string }>
  ): { added: number; blockedByFreeLimit: boolean } => {
    if (incoming.length === 0) return { added: 0, blockedByFreeLimit: false };

    if (!proState.enabled) {
      const remainingSlots = Math.max(0, 1 - deductions.length);
      if (remainingSlots === 0) {
        return { added: 0, blockedByFreeLimit: true };
      }
      const allowed = incoming.slice(0, remainingSlots).map((item, idx) => ({
        id: `ded-${Date.now()}-${idx}`,
        name: item.name,
        amount: item.amount,
        category: item.category,
      }));
      setDeductions((prev) => [...prev, ...allowed]);
      return {
        added: allowed.length,
        blockedByFreeLimit: incoming.length > remainingSlots,
      };
    }

    const addedItems: DeductionItem[] = incoming.map((item, idx) => ({
      id: `ded-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      name: item.name,
      amount: item.amount,
      category: item.category,
    }));
    setDeductions((prev) => [...prev, ...addedItems]);
    return { added: addedItems.length, blockedByFreeLimit: false };
  };

  const handleRemoveDeduction = (id: string) => {
    setDeductions((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearDeductions = () => {
    setDeductions([]);
  };

  const handleUnlockTrialPro = (email: string) => {
    if (proDownloadsUsed >= MAX_FREE_PRO_PDFS) return;
    setInvoice((prev) => ({
      ...prev,
      freelancerEmail: prev.freelancerEmail || email,
    }));
    setProState((prev) => ({
      ...prev,
      enabled: true,
      mode: 'trial',
      showLogoPlaceholder: true,
      removeWatermark: true,
    }));
  };

  const handleUnlockUnlimitedPro = () => {
    try {
      window.localStorage.setItem(OWNER_PRO_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    setProState((prev) => ({
      ...prev,
      enabled: true,
      mode: 'unlimited',
      showLogoPlaceholder: true,
      removeWatermark: true,
    }));
  };

  const handleResetSampleData = () => {
    setAnnualGross(85000);
    setDeductions([]);
    setStateCode('CA');
    setFilingStatus('single');
    setInvoice(getDefaultInvoiceData());
    setSmartQuery('');
    setSmartFeedback(null);
    setInvoiceSyncNotice(null);
    setInvoiceEditedManually(false);
    setProDownloadsUsed(0);
    setProState({
      enabled: false,
      mode: 'trial',
      showLogoPlaceholder: true,
      customLogoUrl: null,
      accentColor: '#065F46',
      removeWatermark: true,
    });
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(OWNER_PRO_KEY);
      window.localStorage.setItem(PRO_DOWNLOADS_KEY, '0');
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen flex flex-col text-[#F8FAFC] relative overflow-x-hidden">
      {/* Previous Obsidian Emerald & Gold Silk Ribbon Background */}
      <img
        src="/assets/aistudio/image_85a9b4c4.png"
        alt=""
        aria-hidden="true"
        className="fixed inset-0 z-0 w-full h-full object-cover pointer-events-none select-none no-print"
      />

      {/* Transparent Smoked-Glass Gold-Rimmed Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-transparent backdrop-blur-sm border-b border-[#E5B85B]/30 no-print">
        <div className="max-w-6xl mx-auto px-6 sm:px-8 h-16 flex items-center justify-between gap-6">
          {/* Left: Metallic gold diamond emblem + ClearLedger */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('calculator');
            }}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <ClearLedgerDiamondEmblem />
            <span className="font-editorial text-2xl font-semibold tracking-tight text-[#EDE5D5]">
              ClearLedger
            </span>
          </a>

          {/* Center: Translucent smoked-glass pill container */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center p-1 rounded-full relative overflow-hidden backdrop-blur-xl border border-[#E5B85B]/35"
            style={{
              background:
                'linear-gradient(172deg, rgba(10,12,11,0.58) 0%, rgba(18,20,16,0.48) 100%)',
              boxShadow:
                '0 10px 28px rgba(0,0,0,0.55), inset 0 1px 0 rgba(254,243,199,0.22)',
            }}
          >
            <button
              type="button"
              onClick={() => setActiveTab('calculator')}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-full transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer border ${
                activeTab === 'calculator'
                  ? 'bg-gradient-to-b from-[#D99B26]/35 to-[#6B4A12]/28 border-[#E5B85B]/70 text-white shadow-[0_0_16px_rgba(229,184,91,0.25),inset_0_1px_0_rgba(254,243,199,0.3)]'
                  : 'border-transparent text-slate-200/80 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <Calculator
                className={`w-3.5 h-3.5 ${activeTab === 'calculator' ? 'text-[#F3CD73]' : 'opacity-80'}`}
                aria-hidden="true"
              />
              <span>1. Tax Estimator</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('invoice')}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-full transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer border ${
                activeTab === 'invoice'
                  ? 'bg-gradient-to-b from-[#D99B26]/35 to-[#6B4A12]/28 border-[#E5B85B]/70 text-white shadow-[0_0_16px_rgba(229,184,91,0.25),inset_0_1px_0_rgba(254,243,199,0.3)]'
                  : 'border-transparent text-slate-200/80 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <FileText
                className={`w-3.5 h-3.5 ${activeTab === 'invoice' ? 'text-[#F3CD73]' : 'opacity-80'}`}
                aria-hidden="true"
              />
              <span>2. Invoice Studio</span>
            </button>

            <button
              type="button"
              onClick={() => setIsProModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-full border border-transparent text-slate-200/85 hover:text-[#FDE68A] hover:bg-white/[0.05] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5 text-[#E5B85B]" aria-hidden="true" />
              <span>Pro Features</span>
            </button>
          </nav>

          {/* Right: Outlined pill button with gold-tinted border */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'calculator') {
                  if (!invoiceEditedManually) {
                    handleCreateInvoiceForIncome(Math.round(annualGross / 12));
                  } else {
                    setActiveTab('invoice');
                  }
                } else {
                  setIsProModalOpen(true);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#EFE6D5] bg-black/35 hover:bg-amber-500/15 border border-[#E5B85B]/55 rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-md shadow-[0_6px_18px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(254,243,199,0.24)]"
            >
              {activeTab === 'calculator' ? (
                <>
                  <span>Create Invoice</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#E5B85B]" aria-hidden="true" />
                </>
              ) : (
                <>
                  <Crown className="w-3.5 h-3.5 text-[#E5B85B]" aria-hidden="true" />
                  <span>ClearLedger Pro</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main id="top" className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 sm:px-8 py-8 space-y-6">
        {/* Mobile-only Capsule Switcher */}
        <div className="flex md:hidden justify-center no-print">
          <div
            role="tablist"
            aria-label="Mobile navigation"
            className="inline-flex items-center bg-white/5 border border-white/10 rounded-full p-1 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'calculator'}
              onClick={() => setActiveTab('calculator')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full border whitespace-nowrap cursor-pointer ${
                activeTab === 'calculator'
                  ? 'border-amber-400/70 bg-amber-500/10 text-amber-300'
                  : 'border-transparent text-slate-300'
              }`}
            >
              1. Tax Estimator
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'invoice'}
              onClick={() => setActiveTab('invoice')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full border whitespace-nowrap cursor-pointer ${
                activeTab === 'invoice'
                  ? 'border-amber-400/70 bg-amber-500/10 text-amber-300'
                  : 'border-transparent text-slate-300'
              }`}
            >
              2. Invoice Studio
            </button>
          </div>
        </div>

        {/* Hero Title + Quick Fill Bar */}
        <div className="space-y-5 no-print">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <h1 className="font-editorial text-4xl sm:text-[44px] leading-none font-medium tracking-tight text-balance">
              {activeTab === 'calculator' ? (
                <>
                  <span className="silk-gold-text">1099</span>{' '}
                  <span className="text-[#F8FAFC]">Tax Estimator</span>
                </>
              ) : (
                <>
                  <span className="silk-gold-text">Client</span>{' '}
                  <span className="text-[#F8FAFC]">Invoice Studio</span>
                </>
              )}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>2026 IRS Schedule SE</span>
              <span aria-hidden="true">·</span>
              <span>Zero-Login US contractor workspace</span>
            </div>
          </div>

          {/* Sleek Transparent Glass Quick Fill Bar */}
          <div className="space-y-2.5">
            <form
              onSubmit={handleSmartAutoFill}
              className="silk-glass-bar relative flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 rounded-2xl px-4 py-2 focus-within:border-[#E5B85B]/75 transition-all"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-[1px] left-16 w-28 h-[2px] rim-glint-top"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-[1px] right-24 w-28 h-[2px] rim-glint-top"
              />

              <div className="flex items-center gap-2.5 flex-1">
                <Zap className="w-4 h-4 text-[#E5B85B] shrink-0 fill-[#E5B85B]/35" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0">
                  Quick Fill :
                </span>
                <input
                  type="text"
                  aria-label="Quick Fill project or income description"
                  value={smartQuery}
                  onChange={(e) => setSmartQuery(e.target.value)}
                  placeholder='Describe your project or income (e.g. "UI Design for Nike, $12,000 in California")'
                  className="w-full py-1.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-300/70 bg-transparent focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-3 shrink-0 justify-end">
                {smartQuery.trim() !== QUICK_FILL_EXAMPLE && (
                  <button
                    type="button"
                    onClick={() => setSmartQuery(QUICK_FILL_EXAMPLE)}
                    className="px-2 py-1.5 text-xs font-medium text-slate-200/80 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Try example
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-[#13352B]/85 via-[#194032]/80 to-[#232B1D]/85 hover:from-[#184437] hover:to-[#2B3523] border border-[#6EE7B7]/50 text-white text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_18px_rgba(16,185,129,0.22),inset_0_1px_0_rgba(209,250,229,0.25)]"
                >
                  <span>Auto-Fill</span>
                  <Sparkles className="w-3.5 h-3.5 text-[#5EE6AF]" aria-hidden="true" />
                </button>
              </div>
            </form>

            {smartFeedback && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-emerald-950/60 border border-emerald-400/35 text-xs text-emerald-100">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399] shrink-0" aria-hidden="true" />
                  <span>{smartFeedback}</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setActiveTab(activeTab === 'calculator' ? 'invoice' : 'calculator')
                  }
                  className="font-semibold text-[#34D399] underline underline-offset-2 hover:text-white whitespace-nowrap cursor-pointer"
                >
                  {activeTab === 'calculator'
                    ? 'Inspect A4 Invoice →'
                    : 'Inspect Tax Vault →'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Active Tab Viewport */}
        {activeTab === 'calculator' ? (
          <TaxCalculator
            freelancerName={invoice.freelancerName}
            annualGross={annualGross}
            setAnnualGross={handleAnnualGrossChange}
            deductions={deductions}
            onAddDeductions={handleAddDeductions}
            onRemoveDeduction={handleRemoveDeduction}
            onClearDeductions={handleClearDeductions}
            stateCode={stateCode}
            setStateCode={setStateCode}
            filingStatus={filingStatus}
            setFilingStatus={setFilingStatus}
            isProEnabled={proState.enabled}
            onOpenProModal={() => setIsProModalOpen(true)}
            onCreateInvoiceForIncome={handleCreateInvoiceForIncome}
          />
        ) : (
          <InvoiceGenerator
            invoice={invoice}
            setInvoice={setInvoice}
            proState={proState}
            setProState={setProState}
            onOpenProModal={() => setIsProModalOpen(true)}
            syncNotice={invoiceSyncNotice}
            onDismissSyncNotice={() => setInvoiceSyncNotice(null)}
            onItemsEdited={() => setInvoiceEditedManually(true)}
            proDownloadsUsed={proDownloadsUsed}
            onProPdfDownloaded={handleProPdfDownloaded}
          />
        )}
      </main>

      {/* Dark Frosted High-Contrast Footer */}
      <footer className="relative z-10 bg-[#050709]/85 backdrop-blur-md border-t border-white/10 no-print mt-8">
        <div className="max-w-6xl mx-auto px-6 sm:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-200">
          <span className="font-medium text-slate-200">
            ClearLedger · Built for US 1099 freelancers &amp; independent contractors
          </span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={handleResetSampleData}
              className="text-slate-200 hover:text-white font-medium underline underline-offset-2 transition-colors cursor-pointer"
            >
              Reset Sample Data
            </button>
            <button
              type="button"
              onClick={() => setIsProModalOpen(true)}
              className="inline-flex items-center gap-1.5 text-amber-300 font-semibold hover:underline underline-offset-2 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ClearLedger Pro ($9/mo)</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Pro Upgrade & Checkout / License Activation Modal */}
      <ProUpgradeModal
        isOpen={isProModalOpen}
        onClose={() => setIsProModalOpen(false)}
        isProEnabled={proState.enabled}
        proMode={proState.mode}
        proDownloadsUsed={proDownloadsUsed}
        freelancerName={invoice.freelancerName}
        freelancerEmail={invoice.freelancerEmail}
        onUnlockTrialPro={handleUnlockTrialPro}
        onUnlockUnlimitedPro={handleUnlockUnlimitedPro}
      />
    </div>
  );
}
