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
    vehicle: { year: 2021, make: 'Ford', model: 'Mustang', vin: '1FA6P8TH5M5123456' },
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

// Demo claim history — used when PostgreSQL/RAG API is unavailable (matches rag-api seed data)
const MOCK_CLAIM_HISTORY: Record<
  string,
  {
    found: boolean;
    policyNumber: string;
    customerName: string;
    priorClaimCount: number;
    totalAmountPaid: number;
    claims: Array<{
      incidentType: string;
      vehicle: string;
      damagedPart: string;
      claimAmountRequested: number;
      amountPaid: number;
      status: string;
      claimDate: string;
    }>;
  }
> = {
  'POL-2024-001234': {
    found: true,
    policyNumber: 'POL-2024-001234',
    customerName: 'Jane Smith',
    priorClaimCount: 2,
    totalAmountPaid: 4630,
    claims: [
      {
        incidentType: 'collision',
        vehicle: '2021 Ford Mustang',
        damagedPart: 'rear bumper',
        claimAmountRequested: 4500,
        amountPaid: 4200,
        status: 'paid',
        claimDate: '2023-08-12',
      },
      {
        incidentType: 'weather',
        vehicle: '2021 Ford Mustang',
        damagedPart: 'windshield',
        claimAmountRequested: 680,
        amountPaid: 430,
        status: 'paid',
        claimDate: '2024-02-03',
      },
    ],
  },
  'POL-2024-005678': {
    found: true,
    policyNumber: 'POL-2024-005678',
    customerName: 'Robert Johnson',
    priorClaimCount: 2,
    totalAmountPaid: 3180,
    claims: [
      {
        incidentType: 'collision',
        vehicle: '2019 Honda CR-V',
        damagedPart: 'driver door',
        claimAmountRequested: 3200,
        amountPaid: 2800,
        status: 'paid',
        claimDate: '2024-05-20',
      },
      {
        incidentType: 'vandalism',
        vehicle: '2019 Honda CR-V',
        damagedPart: 'side mirror',
        claimAmountRequested: 420,
        amountPaid: 380,
        status: 'paid',
        claimDate: '2023-11-02',
      },
    ],
  },
  'POL-2024-009999': {
    found: true,
    policyNumber: 'POL-2024-009999',
    customerName: 'John Doe',
    priorClaimCount: 0,
    totalAmountPaid: 0,
    claims: [],
  },
  'POL-2024-002200': {
    found: true,
    policyNumber: 'POL-2024-002200',
    customerName: 'Michael Torres',
    priorClaimCount: 2,
    totalAmountPaid: 12400,
    claims: [
      {
        incidentType: 'collision',
        vehicle: '2023 Porsche 911 Carrera',
        damagedPart: 'front bumper',
        claimAmountRequested: 22000,
        amountPaid: 8200,
        status: 'denied_partial',
        claimDate: '2024-03-22',
      },
      {
        incidentType: 'collision',
        vehicle: '2023 Porsche 911 Carrera',
        damagedPart: 'headlight assembly',
        claimAmountRequested: 4500,
        amountPaid: 4200,
        status: 'paid',
        claimDate: '2023-06-10',
      },
    ],
  },
};

// Demo parts catalog — matches rag-api seed (used when PostgreSQL unavailable)
const MOCK_PARTS_CATALOG: Record<
  string,
  {
    found: boolean;
    partCode: string;
    description: string;
    make: string;
    model: string;
    aftermarketValue: number;
    notes: string;
  }
> = {
  'NV-FB-2018': { found: true, partCode: 'NV-FB-2018', description: 'Front bumper — aftermarket (Nissan Versa 2015-2019)', make: 'Nissan', model: 'Versa', aftermarketValue: 950, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'KR-RB-2019': { found: true, partCode: 'KR-RB-2019', description: 'Rear bumper — aftermarket (Kia Rio 2018-2020)', make: 'Kia', model: 'Rio', aftermarketValue: 875, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'HY-FB-2020': { found: true, partCode: 'HY-FB-2020', description: 'Front bumper — aftermarket (Hyundai Accent 2018-2022)', make: 'Hyundai', model: 'Accent', aftermarketValue: 825, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'HY-WB-2020': { found: true, partCode: 'HY-WB-2020', description: 'Windshield — aftermarket (Hyundai Accent 2018-2022)', make: 'Hyundai', model: 'Accent', aftermarketValue: 380, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'CH-SP-FB-2019': { found: true, partCode: 'CH-SP-FB-2019', description: 'Front bumper — aftermarket (Chevy Spark 2016-2022)', make: 'Chevrolet', model: 'Spark', aftermarketValue: 720, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'FD-MU-FB-2021': { found: true, partCode: 'FD-MU-FB-2021', description: 'Front bumper — aftermarket (Ford Mustang 2021-2023)', make: 'Ford', model: 'Mustang', aftermarketValue: 3200, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'FD-MU-RB-2021': { found: true, partCode: 'FD-MU-RB-2021', description: 'Rear bumper — aftermarket (Ford Mustang 2021-2023)', make: 'Ford', model: 'Mustang', aftermarketValue: 2800, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'MB-FB-2021': { found: true, partCode: 'MB-FB-2021', description: 'Front bumper assembly — aftermarket (Ford Mustang 2021-2023)', make: 'Ford', model: 'Mustang', aftermarketValue: 3200, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'MB-RB-2021': { found: true, partCode: 'MB-RB-2021', description: 'Rear bumper assembly — aftermarket (Ford Mustang 2021-2023)', make: 'Ford', model: 'Mustang', aftermarketValue: 2800, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'HN-CRV-DR-2019': { found: true, partCode: 'HN-CRV-DR-2019', description: 'Driver door shell — aftermarket (Honda CR-V 2017-2022)', make: 'Honda', model: 'CR-V', aftermarketValue: 1100, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'TY-CAM-FB-2022': { found: true, partCode: 'TY-CAM-FB-2022', description: 'Front bumper — aftermarket (Toyota Camry 2018-2024)', make: 'Toyota', model: 'Camry', aftermarketValue: 2100, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'TY-WB-2021': { found: true, partCode: 'TY-WB-2021', description: 'Windshield — aftermarket (Toyota Camry 2018-2024)', make: 'Toyota', model: 'Camry', aftermarketValue: 450, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'CH-MAL-FB-2020': { found: true, partCode: 'CH-MAL-FB-2020', description: 'Front bumper — aftermarket (Chevy Malibu 2019-2023)', make: 'Chevrolet', model: 'Malibu', aftermarketValue: 1800, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'FD-F150-FB-2021': { found: true, partCode: 'FD-F150-FB-2021', description: 'Front bumper — aftermarket (Ford F-150 2021-2023)', make: 'Ford', model: 'F-150', aftermarketValue: 2400, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'BM-330-FB-2022': { found: true, partCode: 'BM-330-FB-2022', description: 'Front bumper — aftermarket (BMW 330i 2019-2023)', make: 'BMW', model: '330i', aftermarketValue: 4200, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'BM-330-QP-2022': { found: true, partCode: 'BM-330-QP-2022', description: 'Quarter panel — aftermarket (BMW 330i 2019-2023)', make: 'BMW', model: '330i', aftermarketValue: 4800, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'PR-911-FB-2023': { found: true, partCode: 'PR-911-FB-2023', description: 'Front bumper — aftermarket (Porsche 911 2019-2024)', make: 'Porsche', model: '911', aftermarketValue: 8500, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'PR-911-HL-2023': { found: true, partCode: 'PR-911-HL-2023', description: 'Headlight assembly — aftermarket (Porsche 911 2019-2024)', make: 'Porsche', model: '911', aftermarketValue: 4200, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'MB-C300-FB-2022': { found: true, partCode: 'MB-C300-FB-2022', description: 'Front bumper — aftermarket (Mercedes C300 2022-2024)', make: 'Mercedes-Benz', model: 'C300', aftermarketValue: 4800, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'AU-A4-FB-2021': { found: true, partCode: 'AU-A4-FB-2021', description: 'Front bumper — aftermarket (Audi A4 2020-2024)', make: 'Audi', model: 'A4', aftermarketValue: 3900, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'AU-A4-RB-2021': { found: true, partCode: 'AU-A4-RB-2021', description: 'Rear bumper — aftermarket (Audi A4 2020-2024)', make: 'Audi', model: 'A4', aftermarketValue: 3600, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'LX-ES-FB-2023': { found: true, partCode: 'LX-ES-FB-2023', description: 'Front bumper — aftermarket (Lexus ES 350 2019-2024)', make: 'Lexus', model: 'ES 350', aftermarketValue: 3600, notes: 'CAPA-certified aftermarket per company parts catalog.' },
  'LX-ES-HD-2023': { found: true, partCode: 'LX-ES-HD-2023', description: 'Hood panel — aftermarket (Lexus ES 350 2019-2024)', make: 'Lexus', model: 'ES 350', aftermarketValue: 2900, notes: 'CAPA-certified aftermarket per company parts catalog.' },
};

const SAMPLE_PART_CODES = ['MB-FB-2021', 'FD-MU-FB-2021', 'PR-911-FB-2023', 'NV-FB-2018', 'HN-CRV-DR-2019'];

// ── Tool definitions (Anthropic schema) ─────────────────────────────────────

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'get_relevant_information',
    description:
      'Search internal knowledge base for aftermarket part pricing, claim history, and adjuster policies. Use when the user describes vehicle/damage in free text (no part code). Use for claim history when they mention a policy number. Use when they mention a repair quote — extract claim_amount_requested. For an exact lookup when the user provides a catalog part code, prefer part_code_lookup instead.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Vehicle, damage, or repair description (e.g. "2021 Mustang front bumper repair cost")' },
        policy_number: { type: 'string', description: 'Policy number if the user mentioned one (optional)' },
        part_code: { type: 'string', description: 'Part code if mentioned alongside a description (optional)' },
        claim_amount_requested: { type: 'number', description: 'Dollar amount the claimant is seeking — extract from their message (e.g. 20000)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'part_code_lookup',
    description:
      'Look up the exact approved aftermarket value for a catalog part code (e.g. MB-FB-2021, PR-911-FB-2023, NV-FB-2018). Use when the user enters or mentions a unique part code. If they also provide a quote or amount they want, pass claim_amount_requested to evaluate approve/deny/counter-offer against that aftermarket benchmark.',
    input_schema: {
      type: 'object',
      properties: {
        part_code: { type: 'string', description: 'Catalog part code, e.g. MB-FB-2021' },
        claim_amount_requested: { type: 'number', description: 'Optional — amount the user was quoted or is requesting, to evaluate against aftermarket value' },
      },
      required: ['part_code'],
    },
  },
  {
    name: 'save_approved_claim',
    description:
      'Persist an approved claim to the company database so it appears in future claim history. Call ONLY after evaluation recommendation is "approve" and you have policy_number, incident details, and the approved amount_paid. Do NOT use for denied or counter-offer claims.',
    input_schema: {
      type: 'object',
      properties: {
        policy_number: { type: 'string', description: 'Policy number (e.g. POL-2024-001234)' },
        incident_type: { type: 'string', description: 'collision, weather, theft, vandalism, glass, hit-and-run, etc.' },
        damaged_part: { type: 'string', description: 'Part or area damaged, e.g. front bumper' },
        claim_amount_requested: { type: 'number', description: 'Amount the claimant originally requested' },
        amount_paid: { type: 'number', description: 'Approved amount the company will pay' },
        vehicle_year: { type: 'number', description: 'Vehicle model year' },
        vehicle_make: { type: 'string', description: 'Vehicle make, e.g. Ford' },
        vehicle_model: { type: 'string', description: 'Vehicle model, e.g. Mustang' },
        part_code: { type: 'string', description: 'Catalog part code if known (optional)' },
      },
      required: ['policy_number', 'incident_type', 'damaged_part', 'claim_amount_requested', 'amount_paid'],
    },
  },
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
      message: 'Policy not found. Demo policies: POL-2024-001234, POL-2024-005678, POL-2024-009999',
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

type PartInfo = {
  found: true;
  partCode: string;
  description: string;
  make: string;
  model: string;
  aftermarketValue: number;
  notes: string;
};

function evaluateClaimLocally(requested: number, partInfo: PartInfo) {
  const aftermarket = partInfo.aftermarketValue;
  const overage = requested - aftermarket;
  const variance = aftermarket > 0 ? Math.round((overage / aftermarket) * 1000) / 10 : 0;

  if (requested <= aftermarket * 1.15) {
    return {
      recommendation: 'approve',
      decisionSummary: 'CLAIM APPROVED — within aftermarket range.',
      companyProposedAmount: requested,
      claimAmountRequested: requested,
      aftermarketValue: aftermarket,
      variancePercent: variance,
      offerSummary: `The aftermarket value is $${aftermarket.toLocaleString()}. Your request of $${requested.toLocaleString()} is within our approved range and can be approved.`,
      denialReason: null,
      partInfo,
    };
  }
  if (overage >= 10000 || requested > aftermarket * 2) {
    const offerSummary =
      `Based on our aftermarket research, the approved value for this repair is **$${aftermarket.toLocaleString()}**. ` +
      `You are requesting **$${requested.toLocaleString()}**. **Your claim at that amount is denied.** ` +
      `The maximum we can offer for this part is **$${aftermarket.toLocaleString()}**.`;
    return {
      recommendation: 'deny',
      decisionSummary: 'CLAIM DENIED — requested amount far exceeds aftermarket research.',
      companyProposedAmount: aftermarket,
      claimAmountRequested: requested,
      aftermarketValue: aftermarket,
      variancePercent: variance,
      offerSummary,
      denialReason: offerSummary,
      partInfo,
    };
  }
  const offerSummary =
    `The aftermarket value for this repair is **$${aftermarket.toLocaleString()}**. ` +
    `We cannot approve **$${requested.toLocaleString()}**, but we can offer **$${aftermarket.toLocaleString()}** toward this part.`;
  return {
    recommendation: 'counter_offer',
    decisionSummary: 'COUNTER-OFFER — requested amount exceeds aftermarket value.',
    companyProposedAmount: aftermarket,
    claimAmountRequested: requested,
    aftermarketValue: aftermarket,
    variancePercent: variance,
    offerSummary,
    denialReason: null,
    partInfo,
  };
}

async function lookupPartByCode(partCode: string): Promise<PartInfo | { found: false; partCode: string }> {
  const code = partCode.trim().toUpperCase();
  const ragUrl = (process.env.RAG_API_URL || 'http://localhost:5000').replace(/\/$/, '');

  try {
    const res = await fetch(`${ragUrl}/api/parts/${encodeURIComponent(code)}`);
    if (res.ok) {
      const data = (await res.json()) as PartInfo;
      if (data.found) return data;
    }
  } catch {
    /* fall through */
  }

  const mock = MOCK_PARTS_CATALOG[code];
  if (mock) return mock;
  return { found: false as const, partCode: code };
}

async function partCodeLookup(input: {
  part_code: string;
  claim_amount_requested?: number;
}): Promise<unknown> {
  const part = await lookupPartByCode(input.part_code);

  if (!part.found) {
    return {
      found: false,
      partCode: part.partCode,
      message: `Part code "${part.partCode}" was not found in the catalog.`,
      samplePartCodes: SAMPLE_PART_CODES,
      hint: 'Describe the vehicle and damage in chat for an estimate, or try one of the sample codes above.',
    };
  }

  const result: Record<string, unknown> = {
    found: true,
    partCode: part.partCode,
    description: part.description,
    make: part.make,
    model: part.model,
    aftermarketValue: part.aftermarketValue,
    notes: part.notes,
    summary: `Approved aftermarket value for **${part.partCode}** (${part.make} ${part.model} — ${part.description}): **$${part.aftermarketValue.toLocaleString()}**.`,
  };

  if (input.claim_amount_requested != null && input.claim_amount_requested > 0) {
    try {
      const evalResult = await getRelevantInformation({
        query: `${part.description} claim evaluation`,
        part_code: part.partCode,
        claim_amount_requested: input.claim_amount_requested,
      });
      const evaluation = (evalResult as { evaluation?: unknown }).evaluation;
      if (evaluation) {
        result.evaluation = evaluation;
      } else {
        result.evaluation = evaluateClaimLocally(input.claim_amount_requested, part);
      }
    } catch {
      result.evaluation = evaluateClaimLocally(input.claim_amount_requested, part);
    }
  }

  return result;
}

async function getRelevantInformation(input: {
  query: string;
  policy_number?: string;
  part_code?: string;
  claim_amount_requested?: number;
}): Promise<unknown> {
  const ragUrl = (process.env.RAG_API_URL || 'http://localhost:5000').replace(/\/$/, '');
  const warnings: string[] = [];

  try {
    const res = await fetch(`${ragUrl}/api/rag/relevant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: input.query,
        policyNumber: input.policy_number,
        partCode: input.part_code,
        claimAmountRequested: input.claim_amount_requested,
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as Record<string, unknown>;
      const apiWarnings = data.warnings as string[] | undefined;
      if (apiWarnings?.length) warnings.push(...apiWarnings);

      const history = data.claimHistory as { found?: boolean } | null | undefined;
      const partInfo = data.partInfo as { found?: boolean } | null | undefined;
      if (
        history?.found ||
        partInfo?.found ||
        data.evaluation ||
        (data.ragResults as { passedThreshold?: boolean })?.passedThreshold
      ) {
        return { ...data, warnings };
      }
    }
  } catch {
    warnings.push('RAG API request failed — trying fallback lookups.');
  }

  let claimHistory: unknown = null;

  if (input.policy_number) {
    const policyKey = input.policy_number.trim().toUpperCase();
    try {
      const histRes = await fetch(`${ragUrl}/api/claims/history/${encodeURIComponent(policyKey)}`);
      if (histRes.ok) {
        claimHistory = await histRes.json();
      }
    } catch {
      /* fall through to mock */
    }

    if (!claimHistory || !(claimHistory as { found?: boolean }).found) {
      const mock = MOCK_CLAIM_HISTORY[policyKey];
      if (mock) {
        claimHistory = mock;
        warnings.push('Using built-in demo claim history (database unavailable).');
      }
    }
  }

  if (claimHistory) {
    return {
      ragResults: { passedThreshold: false, maxSimilarity: 0, chunks: [] },
      claimHistory,
      partInfo: null,
      evaluation: null,
      warnings,
    };
  }

  if (input.part_code) {
    const part = await lookupPartByCode(input.part_code);
    if (part.found) {
      const evaluation =
        input.claim_amount_requested != null && input.claim_amount_requested > 0
          ? evaluateClaimLocally(input.claim_amount_requested, part)
          : null;
      warnings.push('Using built-in demo parts catalog (database unavailable).');
      return {
        ragResults: { passedThreshold: false, maxSimilarity: 0, chunks: [] },
        claimHistory: null,
        partInfo: part,
        evaluation,
        warnings,
      };
    }
  }

  throw new Error(
    'Knowledge base unavailable. Set OPENROUTER_API_KEY and DATABASE_URL in your shell, then restart npm start.'
  );
}

function appendMockClaim(
  policyKey: string,
  claim: {
    incidentType: string;
    vehicle: string;
    damagedPart: string;
    claimAmountRequested: number;
    amountPaid: number;
    claimDate: string;
  }
) {
  let record = MOCK_CLAIM_HISTORY[policyKey];
  if (!record) {
    record = {
      found: true,
      policyNumber: policyKey,
      customerName: 'Unknown',
      priorClaimCount: 0,
      totalAmountPaid: 0,
      claims: [],
    };
    MOCK_CLAIM_HISTORY[policyKey] = record;
  }
  record.claims.unshift({ ...claim, status: 'paid' });
  record.priorClaimCount = record.claims.length;
  record.totalAmountPaid = record.claims.reduce((sum, c) => sum + c.amountPaid, 0);
}

async function saveApprovedClaim(input: {
  policy_number: string;
  incident_type: string;
  damaged_part: string;
  claim_amount_requested: number;
  amount_paid: number;
  vehicle_year?: number;
  vehicle_make?: string;
  vehicle_model?: string;
  part_code?: string;
}): Promise<unknown> {
  const policyKey = input.policy_number.trim().toUpperCase();
  const ragUrl = (process.env.RAG_API_URL || 'http://localhost:5000').replace(/\/$/, '');
  const body = {
    policyNumber: policyKey,
    incidentType: input.incident_type,
    damagedPart: input.damaged_part,
    claimAmountRequested: input.claim_amount_requested,
    amountPaid: input.amount_paid,
    vehicleYear: input.vehicle_year,
    vehicleMake: input.vehicle_make,
    vehicleModel: input.vehicle_model,
    partCode: input.part_code,
    claimDate: new Date().toISOString(),
  };

  try {
    const res = await fetch(`${ragUrl}/api/claims`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (res.ok) {
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (data.success) return data;
      throw new Error(data.message || 'Failed to save claim to database');
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Failed to save claim')) throw err;
    /* network / DB unavailable — fall through to mock */
  }

  const vehicle = [input.vehicle_year, input.vehicle_make, input.vehicle_model].filter(Boolean).join(' ');
  appendMockClaim(policyKey, {
    incidentType: input.incident_type,
    vehicle: vehicle || 'Unknown vehicle',
    damagedPart: input.damaged_part,
    claimAmountRequested: input.claim_amount_requested,
    amountPaid: input.amount_paid,
    claimDate: new Date().toISOString().slice(0, 10),
  });

  const history = MOCK_CLAIM_HISTORY[policyKey];
  return {
    success: true,
    policyNumber: policyKey,
    message: `Claim approved and saved (demo in-memory store — restart or connect PostgreSQL for permanent storage). Amount paid: $${input.amount_paid.toLocaleString()}.`,
    claim: history.claims[0],
    updatedHistory: history,
    _fallback: 'mock',
  };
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
      case 'get_relevant_information':
        return {
          success: true,
          result: await getRelevantInformation({
            query: String(input.query),
            policy_number: input.policy_number ? String(input.policy_number) : undefined,
            part_code: input.part_code ? String(input.part_code) : undefined,
            claim_amount_requested: input.claim_amount_requested != null ? Number(input.claim_amount_requested) : undefined,
          }),
        };
      case 'part_code_lookup':
        return {
          success: true,
          result: await partCodeLookup({
            part_code: String(input.part_code),
            claim_amount_requested:
              input.claim_amount_requested != null ? Number(input.claim_amount_requested) : undefined,
          }),
        };
      case 'save_approved_claim':
        return {
          success: true,
          result: await saveApprovedClaim({
            policy_number: String(input.policy_number),
            incident_type: String(input.incident_type),
            damaged_part: String(input.damaged_part),
            claim_amount_requested: Number(input.claim_amount_requested),
            amount_paid: Number(input.amount_paid),
            vehicle_year: input.vehicle_year != null ? Number(input.vehicle_year) : undefined,
            vehicle_make: input.vehicle_make ? String(input.vehicle_make) : undefined,
            vehicle_model: input.vehicle_model ? String(input.vehicle_model) : undefined,
            part_code: input.part_code ? String(input.part_code) : undefined,
          }),
        };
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
