import { US_STATES } from './taxEngine';

export interface SmartFillResult {
  annualGross: number | null;
  invoiceAmount: number | null;
  clientName: string | null;
  projectDescription: string | null;
  stateCode: string | null;
  stateName: string | null;
  matchedFields: string[];
}

const STATE_ALIASES: Record<string, string> = {
  california: 'CA',
  cali: 'CA',
  sf: 'CA',
  'san francisco': 'CA',
  'los angeles': 'CA',
  'new york': 'NY',
  nyc: 'NY',
  brooklyn: 'NY',
  manhattan: 'NY',
  texas: 'TX',
  austin: 'TX',
  dallas: 'TX',
  houston: 'TX',
  florida: 'FL',
  miami: 'FL',
  washington: 'WA',
  seattle: 'WA',
  illinois: 'IL',
  chicago: 'IL',
  massachusetts: 'MA',
  boston: 'MA',
  colorado: 'CO',
  denver: 'CO',
  georgia: 'GA',
  atlanta: 'GA',
  'north carolina': 'NC',
  charlotte: 'NC',
  'new jersey': 'NJ',
  pennsylvania: 'PA',
  philadelphia: 'PA',
  virginia: 'VA',
  arizona: 'AZ',
  phoenix: 'AZ',
  tennessee: 'TN',
  nashville: 'TN',
  nevada: 'NV',
  'las vegas': 'NV',
};

function toTitleCase(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => {
      if (!word) return word;
      if (word.length <= 3 && word === word.toUpperCase()) return word; // e.g., UI, UX, LLC, TX
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export function parseSmartFillInput(rawText: string): SmartFillResult {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const matchedFields: string[] = [];

  // 1. Parse US State (full names, city aliases, or 2-letter codes)
  let stateCode: string | null = null;
  let stateName: string | null = null;

  for (const [alias, code] of Object.entries(STATE_ALIASES)) {
    const regex = new RegExp(`\\b${alias}\\b`, 'i');
    if (regex.test(lower)) {
      stateCode = code;
      break;
    }
  }

  if (!stateCode) {
    for (const st of US_STATES) {
      const codeRegex = new RegExp(`\\b${st.code}\\b`, 'i');
      if (codeRegex.test(text)) {
        stateCode = st.code;
        break;
      }
    }
  }

  if (stateCode) {
    stateName = US_STATES.find((s) => s.code === stateCode)?.name ?? null;
    if (stateName) matchedFields.push(stateName);
  }

  // 2. Parse Dollar Amount (supports "$12,000", "$8.5k", "95k", "$150/hr * 40", etc.)
  let parsedAmount: number | null = null;
  const kMatch = text.match(/\$?\s*(\d+(?:\.\d+)?)\s*k\b/i);
  const numMatch = text.match(/\$\s*(\d[\d,]*(?:\.\d+)?)|(\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b)|(\b\d{4,7}(?:\.\d+)?\b)/);

  if (kMatch) {
    parsedAmount = Math.round(parseFloat(kMatch[1]) * 1000);
  } else if (numMatch) {
    const rawNum = (numMatch[1] || numMatch[2] || numMatch[3] || '').replace(/,/g, '');
    const val = parseFloat(rawNum);
    if (!Number.isNaN(val) && val > 0) {
      parsedAmount = Math.round(val);
    }
  }

  const isMonthly = /\/\s*mo\b|per\s+month|monthly|\bmo\b/i.test(lower);
  const isAnnual = /\/\s*yr\b|per\s+year|annual|annually|\byear\b|\byr\b/i.test(lower);

  let annualGross: number | null = null;
  let invoiceAmount: number | null = null;

  if (parsedAmount !== null) {
    if (isMonthly) {
      invoiceAmount = parsedAmount;
      annualGross = parsedAmount * 12;
    } else if (isAnnual) {
      annualGross = parsedAmount;
      invoiceAmount = Math.round(parsedAmount / 12);
    } else {
      invoiceAmount = parsedAmount;
      // Treat project amounts under $25k with a client/project context as direct project total or annualized?
      // Keeping annualGross synced when no cadence is specified makes Tax Vault match the entered figure directly,
      // while monthly phrasing multiplies by 12.
      annualGross = parsedAmount;
    }
    matchedFields.push(`$${parsedAmount.toLocaleString('en-US')}`);
  }

  // 3. Parse Project Description & Client Name
  // Strip out amount and state location phrases first to isolate project + client cleanly
  let cleaned = text
    .replace(/\$?\s*\d+(?:\.\d+)?\s*k\b/gi, '')
    .replace(/\$\s*\d[\d,]*(?:\.\d+)?/g, '')
    .replace(/\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/g, '')
    .replace(/\b\d{4,7}(?:\.\d+)?\b/g, '')
    .replace(/\b(?:per\s+month|monthly|per\s+year|annually|annual|\/\s*mo|\/\s*yr)\b/gi, '');

  if (stateCode) {
    for (const [alias, code] of Object.entries(STATE_ALIASES)) {
      if (code === stateCode) {
        cleaned = cleaned.replace(new RegExp(`(?:\\bin\\s+)?\\b${alias}\\b`, 'gi'), '');
      }
    }
    cleaned = cleaned.replace(new RegExp(`(?:\\bin\\s+)?\\b${stateCode}\\b`, 'gi'), '');
  }

  cleaned = cleaned
    .replace(/\bin\s*$/i, '')
    .replace(/[,;|]+/g, ' · ')
    .replace(/\s+/g, ' ')
    .trim();

  let projectDescription: string | null = null;
  let clientName: string | null = null;

  // Match "<Project> for <Client>"
  const forMatch = cleaned.match(/^(.+?)\s+\bfor\b\s+(.+?)(?:\s*·.*)?$/i);
  if (forMatch) {
    const rawProj = forMatch[1].replace(/^·+|·+$/g, '').trim();
    const rawClient = forMatch[2].replace(/^·+|·+$/g, '').trim();
    if (rawProj) projectDescription = toTitleCase(rawProj);
    if (rawClient) clientName = toTitleCase(rawClient);
  } else {
    // Match "for <Client>"
    const onlyForMatch = cleaned.match(/\bfor\b\s+([^·]+)/i);
    if (onlyForMatch) {
      clientName = toTitleCase(onlyForMatch[1]);
      const remainder = cleaned.replace(onlyForMatch[0], '').replace(/·/g, '').trim();
      if (remainder) projectDescription = toTitleCase(remainder);
    } else {
      // Split on separator if both parts exist
      const parts = cleaned
        .split('·')
        .map((p) => p.trim())
        .filter((p) => p.length > 1);
      if (parts.length >= 2) {
        projectDescription = toTitleCase(parts[0]);
        clientName = toTitleCase(parts[1]);
      } else if (parts.length === 1) {
        projectDescription = toTitleCase(parts[0]);
      }
    }
  }

  if (clientName) matchedFields.push(clientName);
  if (projectDescription) matchedFields.push(projectDescription);

  return {
    annualGross,
    invoiceAmount,
    clientName,
    projectDescription,
    stateCode,
    stateName,
    matchedFields,
  };
}
