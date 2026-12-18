export interface ParsedDeduction {
  name: string;
  amount: number;
  category: string;
}

export const QUICK_DEDUCTION_PRESETS: ParsedDeduction[] = [
  {
    name: 'MacBook Pro',
    amount: 1800,
    category: 'Equipment & Hardware (Sec. 179)',
  },
  {
    name: 'Figma',
    amount: 180,
    category: 'Software & Subscriptions',
  },
  {
    name: 'Home Office',
    amount: 1200,
    category: 'Home Office & Workspace',
  },
  {
    name: 'CPA & Legal',
    amount: 950,
    category: 'Professional & Legal Services',
  },
];

export function inferDeductionCategory(label: string): string {
  const lower = label.toLowerCase();
  if (
    /\b(macbook|laptop|desktop|imac|monitor|ipad|iphone|camera|lens|desk|chair|mic|audio|hardware|gear|equipment|printer|keyboard)\b/.test(
      lower
    )
  ) {
    return 'Equipment & Hardware (Sec. 179)';
  }
  if (
    /\b(figma|adobe|software|saas|notion|slack|linear|github|vercel|aws|hosting|domain|ai|chatgpt|claude|subscription|app|cloud|zoom)\b/.test(
      lower
    )
  ) {
    return 'Software & Subscriptions';
  }
  if (
    /\b(home\s*office|rent|studio|coworking|internet|wifi|utilities|electricity|workspace)\b/.test(
      lower
    )
  ) {
    return 'Home Office & Workspace';
  }
  if (
    /\b(flight|hotel|uber|lyft|mileage|gas|parking|travel|train|meal|coffee|dinner|lunch)\b/.test(
      lower
    )
  ) {
    return 'Travel & Client Meals';
  }
  if (
    /\b(cpa|accountant|legal|attorney|lawyer|bookkeep|insurance|tax\s*prep|consulting|advisory|ads|marketing|seo|webflow)\b/.test(
      lower
    )
  ) {
    return 'Professional & Marketing';
  }
  return 'Schedule C Business Expense';
}

function toTitleLabel(raw: string): string {
  const cleaned = raw
    .replace(/^[\s,;\-–—•]+|[\s,;\-–—•]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Business Expense';
  return cleaned
    .split(' ')
    .map((word) => {
      if (word.length <= 3 && word === word.toUpperCase()) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

/**
 * Parses plain-English business deduction entries like:
 * "MacBook Pro $1,800, Figma $180, Home Office $1,200"
 */
export function parseDeductionsInput(rawText: string): ParsedDeduction[] {
  const segments = rawText
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const results: ParsedDeduction[] = [];

  for (const segment of segments) {
    const kMatch = segment.match(/\$?\s*(\d+(?:\.\d+)?)\s*k\b/i);
    const numMatch = segment.match(
      /\$\s*(\d[\d,]*(?:\.\d+)?)|(\b\d[\d,]*(?:\.\d+)?\b)/
    );

    let amount = 0;
    let matchedToken = '';

    if (kMatch) {
      amount = Math.round(parseFloat(kMatch[1]) * 1000);
      matchedToken = kMatch[0];
    } else if (numMatch) {
      const rawNum = (numMatch[1] || numMatch[2] || '').replace(/,/g, '');
      const val = parseFloat(rawNum);
      if (Number.isFinite(val) && val > 0) {
        amount = Math.round(val);
        matchedToken = numMatch[0];
      }
    }

    if (amount <= 0) continue;

    const isMonthly = /\/\s*mo\b|per\s+month|monthly/i.test(segment);
    const annualAmount = isMonthly ? amount * 12 : amount;

    const labelRaw = segment
      .replace(matchedToken, ' ')
      .replace(/\b(?:per\s+month|monthly|\/\s*mo|per\s+year|annually|\/\s*yr)\b/gi, ' ')
      .replace(/[:\-–—]+/g, ' ');

    const name = toTitleLabel(labelRaw);
    results.push({
      name: isMonthly ? `${name} (Annualized)` : name,
      amount: annualAmount,
      category: inferDeductionCategory(name),
    });
  }

  return results;
}
