import type { ToolDefinition } from './types';

// ── Mock policy database ──────────────────────────────────────────────────────

const MOCK_POLICIES: Record<
  string,
  {
    policyNumber: string;
    holderName: string;
    status: string;
    effectiveDate: string;
    expirationDate: string;
    vehicle: { year: number; make: string; model: string; vin: string };
    coverage: {
      liability: string;
      collision: { limit: string; deductible: number };
      comprehensive: { limit: string; deductible: number };
      rental: string;
      roadside: boolean;
    };
  }
> = {
  'POL-2024-001234': {
    policyNumber: 'POL-2024-001234',
    holderName: 'Jane Smith',
    status: 'Active',
    effectiveDate: '2024-01-15',
    expirationDate: '2025-01-15',
    vehicle: { year: 2021, make: 'Toyota', model: 'Camry', vin: '4T1BF1FK5MU123456' },
    coverage: {
      liability: '100/300/100',
      collision: { limit: 'Actual Cash Value', deductible: 500 },
      comprehensive: { limit: 'Actual Cash Value', deductible: 250 },
      rental: '$40/day, max 30 days',
      roadside: true,
    },
  },
  'POL-2024-005678': {
    policyNumber: 'POL-2024-005678',
    holderName: 'Robert Johnson',
    status: 'Active',
    effectiveDate: '2024-03-01',
    expirationDate: '2025-03-01',
    vehicle: { year: 2019, make: 'Honda', model: 'CR-V', vin: '2HKRW2H89KH789012' },
    coverage: {
      liability: '50/100/50',
      collision: { limit: 'Actual Cash Value', deductible: 1000 },
      comprehensive: { limit: 'Actual Cash Value', deductible: 500 },
      rental: '$30/day, max 20 days',
      roadside: true,
    },
  },
  'POL-2023-009999': {
    policyNumber: 'POL-2023-009999',
    holderName: 'Maria Garcia',
    status: 'Active',
    effectiveDate: '2023-06-01',
    expirationDate: '2024-06-01',
    vehicle: { year: 2022, make: 'Ford', model: 'F-150', vin: '1FTEW1EP5NFA34567' },
    coverage: {
      liability: '250/500/100',
      collision: { limit: 'Actual Cash Value', deductible: 750 },
      comprehensive: { limit: 'Actual Cash Value', deductible: 750 },
      rental: '$50/day, max 30 days',
      roadside: true,
    },
  },
};

// ── Tool definitions (Anthropic schema) ─────────────────────────────────────

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'web_search',
    description:
      'Search the web for current information about auto insurance regulations, vehicle recalls, repair cost benchmarks, state filing requirements, or insurer procedures.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'The search query' },
        max_results: { type: 'number', description: 'Maximum number of results (default 5)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'web_fetch',
    description:
      'Fetch and read the text content of a specific URL. Use after web_search when a particular page has useful details.',
    input_schema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'The full URL to fetch' },
      },
      required: ['url'],
    },
  },
  {
    name: 'policy_lookup',
    description:
      'Look up an auto insurance policy by policy number. Returns coverage details, deductibles, vehicle info, and policyholder name.',
    input_schema: {
      type: 'object',
      properties: {
        policy_number: { type: 'string', description: 'Policy number (e.g. POL-2024-001234)' },
      },
      required: ['policy_number'],
    },
  },
  {
    name: 'claim_estimator',
    description:
      'Estimate repair cost range for vehicle damage and whether filing a claim is likely worthwhile given a deductible. Returns a rough range only — not a guarantee.',
    input_schema: {
      type: 'object',
      properties: {
        incident_type: {
          type: 'string',
          description: 'Type of incident: collision, theft, vandalism, weather, hit-and-run, glass, etc.',
        },
        damage_description: { type: 'string', description: 'Description of the damage' },
        deductible: { type: 'number', description: 'Policy deductible in dollars' },
        vehicle_year: { type: 'number', description: 'Vehicle model year' },
      },
      required: ['incident_type', 'damage_description', 'deductible'],
    },
  },
  {
    name: 'accident_report_analyzer',
    description:
      'Analyze police or accident report text and extract structured facts: parties, vehicles, location, date/time, fault indicators, and injuries mentioned.',
    input_schema: {
      type: 'object',
      properties: {
        report_text: { type: 'string', description: 'Full or partial text of the accident/police report' },
      },
      required: ['report_text'],
    },
  },
];

// ── Tool implementations ──────────────────────────────────────────────────────

async function webSearch(query: string, maxResults = 5): Promise<unknown> {
  const apiKey = process.env.SERP_API_KEY?.trim();

  if (apiKey) {
    const url = new URL('https://serpapi.com/search.json');
    url.searchParams.set('engine', 'google');
    url.searchParams.set('q', query);
    url.searchParams.set('num', String(maxResults));
    url.searchParams.set('api_key', apiKey);

    const res = await fetch(url.toString());
    if (!res.ok) throw new Error(`Search API error (${res.status})`);

    const data = (await res.json()) as {
      organic_results?: Array<{ title: string; link: string; snippet: string }>;
    };

    return {
      source: 'serpapi',
      query,
      results: (data.organic_results || []).slice(0, maxResults).map((r) => ({
        title: r.title,
        url: r.link,
        snippet: r.snippet,
      })),
    };
  }

  // Fallback: DuckDuckGo instant answer API (no key required)
  const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1`;
  const res = await fetch(ddgUrl, { headers: { 'User-Agent': 'AutoInsuranceAgent/1.0' } });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);

  const data = (await res.json()) as {
    AbstractText?: string;
    AbstractURL?: string;
    Heading?: string;
    RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
  };

  const results: Array<{ title: string; url: string; snippet: string }> = [];

  if (data.AbstractText) {
    results.push({
      title: data.Heading || query,
      url: data.AbstractURL || '',
      snippet: data.AbstractText,
    });
  }

  for (const topic of data.RelatedTopics || []) {
    if (topic.Text && topic.FirstURL) {
      results.push({ title: topic.Text.slice(0, 80), url: topic.FirstURL, snippet: topic.Text });
    }
    if (results.length >= maxResults) break;
  }

  return {
    source: 'duckduckgo',
    query,
    results: results.slice(0, maxResults),
    note: results.length === 0 ? 'No results found. Try rephrasing the query or use web_fetch with a known URL.' : undefined,
  };
}

async function webFetch(url: string): Promise<unknown> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('Invalid URL');
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only http and https URLs are supported');
  }

  const res = await fetch(url, {
    headers: { 'User-Agent': 'AutoInsuranceAgent/1.0', Accept: 'text/html,application/xhtml+xml,text/plain' },
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) throw new Error(`Failed to fetch URL (${res.status})`);

  const contentType = res.headers.get('content-type') || '';
  const raw = await res.text();

  const text = contentType.includes('html') ? stripHtml(raw) : raw;
  const truncated = text.slice(0, 8000);

  return {
    url,
    contentType,
    length: text.length,
    truncated: text.length > 8000,
    content: truncated,
  };
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function policyLookup(policyNumber: string): unknown {
  const normalized = policyNumber.trim().toUpperCase();
  const policy = MOCK_POLICIES[normalized];

  if (!policy) {
    return {
      found: false,
      policy_number: normalized,
      message: 'Policy not found. Demo policies: POL-2024-001234, POL-2024-005678, POL-2023-009999',
    };
  }

  return { found: true, policy };
}

function claimEstimator(input: {
  incident_type: string;
  damage_description: string;
  deductible: number;
  vehicle_year?: number;
}): unknown {
  const desc = input.damage_description.toLowerCase();
  const type = input.incident_type.toLowerCase();
  const ageFactor = input.vehicle_year ? Math.max(0.8, 1 - (new Date().getFullYear() - input.vehicle_year) * 0.03) : 1;

  let baseLow = 800;
  let baseHigh = 2500;

  if (type.includes('glass') || desc.includes('windshield') || desc.includes('window')) {
    baseLow = 200;
    baseHigh = 800;
  } else if (type.includes('theft') || desc.includes('stolen')) {
    baseLow = 5000;
    baseHigh = 25000;
  } else if (desc.includes('total') || desc.includes('frame') || desc.includes('airbag')) {
    baseLow = 8000;
    baseHigh = 18000;
  } else if (desc.includes('bumper') || desc.includes('fender') || desc.includes('minor')) {
    baseLow = 500;
    baseHigh = 2000;
  } else if (desc.includes('door') || desc.includes('quarter panel')) {
    baseLow = 1500;
    baseHigh = 4500;
  }

  const low = Math.round(baseLow * ageFactor);
  const high = Math.round(baseHigh * ageFactor);
  const deductible = input.deductible;
  const likelyPayoutLow = Math.max(0, low - deductible);
  const likelyPayoutHigh = Math.max(0, high - deductible);

  let recommendation: string;
  if (high <= deductible) {
    recommendation = 'Estimated repair cost may be at or below your deductible — paying out of pocket may be more cost-effective.';
  } else if (low > deductible) {
    recommendation = 'Estimated repair cost likely exceeds your deductible — filing a claim may be worthwhile.';
  } else {
    recommendation = 'Repair cost may be close to your deductible — consider getting a repair shop estimate before deciding.';
  }

  return {
    incident_type: input.incident_type,
    estimated_repair_range: { low, high, currency: 'USD' },
    deductible,
    estimated_payout_range: { low: likelyPayoutLow, high: likelyPayoutHigh, currency: 'USD' },
    recommendation,
    disclaimer: 'This is a rough estimate for guidance only. An adjuster will provide the official assessment.',
  };
}

function accidentReportAnalyzer(reportText: string): unknown {
  const text = reportText.trim();
  const lower = text.toLowerCase();

  const dateMatch = text.match(/\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\b/);
  const timeMatch = text.match(/\b(\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)?)\b/);

  const plateMatches = text.match(/\b[A-Z0-9]{2,8}\b/g) || [];
  const vinMatch = text.match(/\b[A-HJ-NPR-Z0-9]{17}\b/i);

  const parties: string[] = [];
  const driverPattern = /driver[:\s]+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/gi;
  let m: RegExpExecArray | null;
  while ((m = driverPattern.exec(text)) !== null) {
    parties.push(m[1]);
  }

  const locationHints: string[] = [];
  const locPattern = /(?:at|on|near|intersection of)\s+([^.\n]{5,60})/gi;
  while ((m = locPattern.exec(text)) !== null) {
    locationHints.push(m[1].trim());
  }

  const faultIndicators: string[] = [];
  if (/at.?fault|failed to yield|ran (?:a )?red|speeding|negligent|careless/i.test(text)) {
    faultIndicators.push('Language suggests fault determination in report');
  }
  if (/not at.?fault|no fault|victim|parked legally/i.test(text)) {
    faultIndicators.push('Language suggests not-at-fault party identified');
  }

  const injuriesMentioned = /injur(y|ies|ed)|ambulance|hospital|medical/i.test(text);
  const policeReportNumber = text.match(/(?:report|case|incident)\s*(?:#|no\.?|number)[:\s]*([A-Z0-9\-]+)/i);

  return {
    extracted: {
      date: dateMatch?.[1] || null,
      time: timeMatch?.[1] || null,
      location_hints: locationHints.slice(0, 3),
      parties_mentioned: [...new Set(parties)],
      possible_plates: [...new Set(plateMatches)].slice(0, 5),
      vin: vinMatch?.[0]?.toUpperCase() || null,
      police_report_number: policeReportNumber?.[1] || null,
      injuries_mentioned: injuriesMentioned,
      fault_indicators: faultIndicators,
      incident_keywords: extractKeywords(lower),
    },
    summary: buildReportSummary(text, injuriesMentioned, faultIndicators),
    disclaimer: 'Automated extraction — verify all details against the official report.',
  };
}

function extractKeywords(lower: string): string[] {
  const keywords = ['collision', 'rear-end', 'side-swipe', 'hit and run', 'theft', 'vandalism', 'weather', 'hail'];
  return keywords.filter((k) => lower.includes(k));
}

function buildReportSummary(text: string, injuries: boolean, fault: string[]): string {
  const preview = text.slice(0, 300).replace(/\s+/g, ' ');
  return `Report preview: "${preview}${text.length > 300 ? '…' : ''}" | Injuries mentioned: ${injuries ? 'yes' : 'no'} | Fault notes: ${fault.length ? fault.join('; ') : 'none detected'}`;
}

export async function executeTool(
  name: string,
  input: Record<string, unknown>
): Promise<{ success: boolean; result: unknown; error?: string }> {
  try {
    switch (name) {
      case 'web_search':
        return {
          success: true,
          result: await webSearch(String(input.query), Number(input.max_results) || 5),
        };
      case 'web_fetch':
        return { success: true, result: await webFetch(String(input.url)) };
      case 'policy_lookup':
        return { success: true, result: policyLookup(String(input.policy_number)) };
      case 'claim_estimator':
        return {
          success: true,
          result: claimEstimator({
            incident_type: String(input.incident_type),
            damage_description: String(input.damage_description),
            deductible: Number(input.deductible),
            vehicle_year: input.vehicle_year ? Number(input.vehicle_year) : undefined,
          }),
        };
      case 'accident_report_analyzer':
        return { success: true, result: accidentReportAnalyzer(String(input.report_text)) };
      default:
        return { success: false, result: null, error: `Unknown tool: ${name}` };
    }
  } catch (err) {
    return {
      success: false,
      result: null,
      error: err instanceof Error ? err.message : 'Tool execution failed',
    };
  }
}
