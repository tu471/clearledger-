import React from 'react';
import { Crown, ListChecks } from 'lucide-react';
import { formatUSD } from '../utils/taxEngine';

interface ShieldEmblemProps {
  size?: number;
}

const GoldShieldStarEmblem: React.FC<ShieldEmblemProps> = ({ size = 42 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className="shrink-0 drop-shadow-[0_0_12px_rgba(235,195,105,0.5)]"
  >
    <path
      d="M24 4L40 10.5V22.5C40 32.8 33.2 40.6 24 44C14.8 40.6 8 32.8 8 22.5V10.5L24 4Z"
      fill="rgba(235, 195, 105, 0.08)"
      stroke="#E5B85B"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M24 8L36 13V22.5C36 30.4 30.8 36.6 24 39.6C17.2 36.6 12 30.4 12 22.5V13L24 8Z"
      stroke="#E5B85B"
      strokeOpacity="0.35"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    <path
      d="M24 15.5L26.2 20.1L31.2 20.8L27.5 24.3L28.4 29.3L24 26.9L19.6 29.3L20.5 24.3L16.8 20.8L21.8 20.1L24 15.5Z"
      fill="#F3CD73"
      fillOpacity="0.2"
      stroke="#F3CD73"
      strokeWidth="1.35"
      strokeLinejoin="round"
    />
  </svg>
);

const VaultSilkAmbientLayer: React.FC = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
    {/* Luminous emerald-jade & warm-gold silk light inside transparent card */}
    <div className="absolute -top-10 right-8 h-64 w-80 rounded-full bg-emerald-500/28 blur-3xl" />
    <div className="absolute top-12 left-1/3 h-44 w-72 rounded-full bg-teal-400/18 blur-3xl" />
    <div className="absolute -bottom-16 -left-8 h-60 w-64 rounded-full bg-[#D99B26]/26 blur-3xl" />
    <div className="absolute -bottom-8 right-0 h-44 w-60 rounded-full bg-[#E5B85B]/20 blur-3xl" />
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 640 320"
      preserveAspectRatio="none"
      fill="none"
    >
      <defs>
        <filter id="vaultSilkSmoke" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <filter id="vaultSilkFine" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
        <linearGradient id="vaultEmeraldSilk" x1="120" y1="310" x2="620" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#064E3B" stopOpacity="0.08" />
          <stop offset="45%" stopColor="#10B981" stopOpacity="0.42" />
          <stop offset="78%" stopColor="#6EE7B7" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#E5B85B" stopOpacity="0.20" />
        </linearGradient>
        <linearGradient id="vaultGoldSilk" x1="0" y1="290" x2="640" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E5B85B" stopOpacity="0.38" />
          <stop offset="55%" stopColor="#10B981" stopOpacity="0.20" />
          <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.28" />
        </linearGradient>
      </defs>
      <g filter="url(#vaultSilkSmoke)">
        <path d="M-30 295 C 140 245, 290 120, 660 20" stroke="url(#vaultEmeraldSilk)" strokeWidth="64" />
        <path d="M120 330 C 260 220, 390 165, 650 85" stroke="url(#vaultEmeraldSilk)" strokeWidth="36" />
        <path d="M-20 265 C 160 215, 330 245, 650 185" stroke="url(#vaultGoldSilk)" strokeWidth="22" />
      </g>
      <g filter="url(#vaultSilkFine)">
        <path d="M190 325 C 330 205, 455 95, 650 50" stroke="#A7F3D0" strokeOpacity="0.24" strokeWidth="2" />
        <path d="M-10 275 C 190 215, 385 185, 650 205" stroke="#FDE68A" strokeOpacity="0.22" strokeWidth="1.5" />
      </g>
    </svg>
  </div>
);

interface TaxVaultCardProps {
  freelancerName: string;
  totalTaxSetAside: number;
  monthlySetAside: number;
  quarterlyEstimatedPayment: number;
  effectiveTaxRateOfGross: number;
  effectiveTaxRateOfNet: number;
  nextDeadlineDate: string;
  nextDeadlineQuarter: string;
}

export const TaxVaultGlassCard: React.FC<TaxVaultCardProps> = ({
  freelancerName,
  totalTaxSetAside,
  monthlySetAside,
  quarterlyEstimatedPayment,
  effectiveTaxRateOfGross,
  effectiveTaxRateOfNet,
  nextDeadlineDate,
  nextDeadlineQuarter,
}) => {
  const displayHolder = (freelancerName || 'ALEX RIVERA DESIGN LLC').toUpperCase();

  return (
    <div className="relative overflow-hidden rounded-2xl">
      <VaultSilkAmbientLayer />

      <div
        className="relative overflow-hidden rounded-2xl border border-[#E5B85B]/65 p-6 sm:p-7 backdrop-blur-md"
        style={{
          background:
            'linear-gradient(132deg, rgba(10,14,12,0.36) 0%, rgba(8,24,19,0.26) 52%, rgba(18,15,9,0.38) 100%)',
          boxShadow:
            '0 28px 60px -12px rgba(0,0,0,0.88), 0 0 38px rgba(229,184,91,0.20), inset 0 1px 0 rgba(254,243,199,0.55), inset 0 -1px 0 rgba(229,184,91,0.36)',
        }}
      >
        {/* Bright Specular Rim Light Flares */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] left-1/3 w-44 h-[2.5px] rim-glint-top"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-[1px] left-10 w-24 h-[2px] rim-glint-top"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[1px] right-12 w-36 h-[2.5px] rim-glint-top"
        />

        <div className="relative z-10 space-y-5">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#E5B85B]/22 to-[#0B1210]/45 border border-[#E5B85B]/55 flex items-center justify-center backdrop-blur-md shadow-[inset_0_1px_0_rgba(254,243,199,0.38)]">
                <ListChecks className="w-5 h-5 text-[#F3CD73]" aria-hidden="true" />
              </div>
              <div>
                <div className="text-[11px] font-semibold tracking-[0.24em] text-[#E5B85B] uppercase">
                  2026 IRS TAX VAULT
                </div>
                <div className="text-sm text-slate-200/90 mt-0.5">
                  Recommended Tax Set-Aside
                </div>
              </div>
            </div>

            <GoldShieldStarEmblem size={42} />
          </div>

          {/* Centerpiece Metric + Quarterly Sub-Box */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pt-1">
            <div className="space-y-2">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-4xl sm:text-[46px] leading-none font-semibold tabular-nums tracking-tight silk-gold-text">
                  {formatUSD(totalTaxSetAside)}
                </span>
                <span className="text-sm sm:text-base tabular-nums text-slate-100/90 font-normal">
                  / yr <span className="mx-1 text-[#E5B85B]/75">·</span> {formatUSD(monthlySetAside)} / mo
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-slate-200/85 max-w-md leading-relaxed">
                Reserve{' '}
                <strong className="font-semibold text-white tabular-nums">
                  {effectiveTaxRateOfGross.toFixed(1)}%
                </strong>{' '}
                of gross revenue ({effectiveTaxRateOfNet.toFixed(1)}% of net profit) in a dedicated tax account to stay penalty-free.
              </p>
            </div>

            {/* Quarterly Payment Frosted Inset Box */}
            <div
              className="shrink-0 rounded-xl px-5 py-3.5 sm:text-right backdrop-blur-md border border-[#E5B85B]/40"
              style={{
                background:
                  'linear-gradient(155deg, rgba(229,184,91,0.10) 0%, rgba(7,10,9,0.48) 100%)',
                boxShadow: 'inset 0 1px 0 rgba(254,243,199,0.28)',
              }}
            >
              <div className="text-[11px] text-slate-200/90 font-medium">
                Quarterly {nextDeadlineQuarter} Payment
              </div>
              <div className="text-xl sm:text-2xl font-semibold tabular-nums silk-gold-text mt-1">
                {formatUSD(quarterlyEstimatedPayment)}
              </div>
              <div className="text-[11px] tabular-nums text-slate-300/85 mt-1">
                Due {nextDeadlineDate}
              </div>
            </div>
          </div>

          {/* Card Footer Strip (2-Line Account Holder on Left, Spec Strip on Right) */}
          <div className="pt-4 border-t border-[#E5B85B]/25 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#D4B475]/85">
                Account Holder
              </div>
              <div className="text-xs sm:text-sm font-medium tracking-[0.16em] text-slate-100 truncate max-w-[260px] sm:max-w-xs mt-0.5">
                {displayHolder}
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-[11px] tracking-[0.16em] text-[#E5B85B] font-medium tabular-nums">
              <span>SE + FED + STATE</span>
              <span aria-hidden="true" className="text-[#E5B85B]/55">·</span>
              <span>1040-ES READY</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ProMembershipGlassCardProps {
  freelancerName: string;
}

export const ProMembershipGlassCard: React.FC<ProMembershipGlassCardProps> = ({
  freelancerName,
}) => {
  const displayHolder = (freelancerName || 'ALEX RIVERA DESIGN LLC').toUpperCase();

  return (
    <div className="relative overflow-hidden rounded-xl">
      <VaultSilkAmbientLayer />

      <div
        className="relative overflow-hidden rounded-xl border border-[#E5B85B]/60 p-4 backdrop-blur-md"
        style={{
          background:
            'linear-gradient(135deg, rgba(12,15,12,0.45) 0%, rgba(8,22,18,0.36) 52%, rgba(20,17,10,0.46) 100%)',
          boxShadow:
            '0 20px 40px rgba(0,0,0,0.75), 0 0 26px rgba(229,184,91,0.18), inset 0 1px 0 rgba(254,243,199,0.42)',
        }}
      >
        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-[#E5B85B]/15 border border-[#E5B85B]/45 backdrop-blur-md">
                <Crown className="w-4 h-4 text-[#F3CD73]" aria-hidden="true" />
              </div>
              <div>
                <div className="text-[10px] font-semibold tracking-[0.2em] text-[#E5B85B]">
                  CLEARLEDGER PRO
                </div>
                <div className="text-[11px] text-slate-200/85">
                  Executive Contractor Pass
                </div>
              </div>
            </div>
            <GoldShieldStarEmblem size={34} />
          </div>

          <div className="flex items-baseline justify-between gap-2 pt-2.5 border-t border-[#E5B85B]/25">
            <div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#D4B475]/85">
                Issued To
              </div>
              <div className="text-xs font-medium tracking-[0.14em] text-slate-100 truncate max-w-[210px] mt-0.5">
                {displayHolder}
              </div>
            </div>
            <div className="text-right">
              <div className="text-lg font-semibold tabular-nums silk-gold-text">
                $9<span className="text-xs font-normal text-[#E5B85B]/85">/mo</span>
              </div>
              <div className="text-[10px] tracking-[0.14em] text-slate-300/85">WHITE-LABEL PDF</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
