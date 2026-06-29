/** Demo claim data — matches PostgreSQL seed; used when DB is unavailable */

export const DEMO_CLAIM_HISTORY = {
  'POL-2024-001234': {
    found: true,
    policyNumber: 'POL-2024-001234',
    customerName: 'Jane Smith',
    priorClaimCount: 2,
    totalAmountPaid: 4630,
    claims: [
      { incidentType: 'collision', vehicle: '2021 Ford Mustang', damagedPart: 'rear bumper', claimAmountRequested: 4500, amountPaid: 4200, status: 'paid', claimDate: '2023-08-12' },
      { incidentType: 'weather', vehicle: '2021 Ford Mustang', damagedPart: 'windshield', claimAmountRequested: 680, amountPaid: 430, status: 'paid', claimDate: '2024-02-03' },
    ],
  },
  'POL-2024-005678': {
    found: true,
    policyNumber: 'POL-2024-005678',
    customerName: 'Robert Johnson',
    priorClaimCount: 2,
    totalAmountPaid: 3180,
    claims: [
      { incidentType: 'collision', vehicle: '2019 Honda CR-V', damagedPart: 'driver door', claimAmountRequested: 3200, amountPaid: 2800, status: 'paid', claimDate: '2024-05-20' },
      { incidentType: 'vandalism', vehicle: '2019 Honda CR-V', damagedPart: 'side mirror', claimAmountRequested: 420, amountPaid: 380, status: 'paid', claimDate: '2023-11-02' },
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
      { incidentType: 'collision', vehicle: '2023 Porsche 911 Carrera', damagedPart: 'front bumper', claimAmountRequested: 22000, amountPaid: 8200, status: 'denied_partial', claimDate: '2024-03-22' },
      { incidentType: 'collision', vehicle: '2023 Porsche 911 Carrera', damagedPart: 'headlight assembly', claimAmountRequested: 4500, amountPaid: 4200, status: 'paid', claimDate: '2023-06-10' },
    ],
  },
};

export const DEMO_CUSTOMERS = [
  { policyNumber: 'POL-2024-001234', name: 'Jane Smith', claimCount: 2 },
  { policyNumber: 'POL-2024-005678', name: 'Robert Johnson', claimCount: 2 },
  { policyNumber: 'POL-2024-009999', name: 'John Doe', claimCount: 0 },
  { policyNumber: 'POL-2024-002200', name: 'Michael Torres', claimCount: 2 },
];

export function getDemoHistory(policyNumber) {
  const key = policyNumber.trim().toUpperCase();
  const record = DEMO_CLAIM_HISTORY[key];
  const added = adminAddedClaims
    .filter((c) => c.policyNumber.toUpperCase() === key)
    .map((c) => ({
      incidentType: c.incidentType,
      vehicle: c.vehicle,
      damagedPart: c.damagedPart,
      claimAmountRequested: c.claimAmountRequested,
      amountPaid: c.amountPaid,
      status: c.status,
      claimDate: c.claimDate,
      _id: c.id,
    }));

  if (!record && added.length === 0) {
    return { found: false, policyNumber: key, customerName: '', priorClaimCount: 0, totalAmountPaid: 0, claims: [] };
  }

  const claims = [...added, ...(record?.claims || [])];
  const customerName = record?.customerName || added[0]?.customerName || 'Unknown';
  return {
    found: true,
    policyNumber: key,
    customerName,
    priorClaimCount: claims.length,
    totalAmountPaid: claims.reduce((s, c) => s + (c.amountPaid || 0), 0),
    claims,
    _demo: true,
  };
}

export function getDemoAllClaims() {
  const rows = [];
  let n = 1;
  Object.values(DEMO_CLAIM_HISTORY).forEach((h) => {
    h.claims.forEach((c) => {
      rows.push({
        id: `demo-${n++}`,
        policyNumber: h.policyNumber,
        customerName: h.customerName,
        incidentType: c.incidentType,
        vehicle: c.vehicle,
        damagedPart: c.damagedPart,
        claimAmountRequested: c.claimAmountRequested,
        amountPaid: c.amountPaid,
        status: c.status,
        claimDate: c.claimDate,
      });
    });
  });
  return rows.sort((a, b) => new Date(b.claimDate) - new Date(a.claimDate));
}

const adminAddedClaims = [];

export function addDemoClaim(claim) {
  adminAddedClaims.unshift({ ...claim, id: claim.id || `admin-${Date.now()}` });
}

export function updateDemoClaim(claimId, updates) {
  const idx = adminAddedClaims.findIndex((c) => c.id === claimId);
  if (idx < 0) return false;
  adminAddedClaims[idx] = { ...adminAddedClaims[idx], ...updates };
  return true;
}

export function deleteDemoClaim(claimId) {
  const idx = adminAddedClaims.findIndex((c) => c.id === claimId);
  if (idx < 0) return false;
  adminAddedClaims.splice(idx, 1);
  return true;
}

export function getDemoAllClaimsWithAdded() {
  const base = getDemoAllClaims();
  return [...adminAddedClaims, ...base].sort((a, b) => new Date(b.claimDate) - new Date(a.claimDate));
}

function estimateHighLevel(incidentType, damagedPart) {
  const q = (damagedPart || '').toLowerCase();
  const inc = (incidentType || '').toLowerCase();
  if (inc.includes('glass') || q.includes('windshield')) return 450;
  if (q.includes('mirror')) return 380;
  if (q.includes('bumper') || q.includes('fender')) return 2500;
  if (q.includes('door') || q.includes('quarter')) return 3500;
  if (inc.includes('theft')) return 8000;
  if (inc.includes('weather') || q.includes('hail')) return 2000;
  if (inc.includes('vandalism')) return 1200;
  return 3000;
}

function buildDemoEvalResult(requested, aftermarket, isHighLevel, part) {
  const overage = requested - aftermarket;
  let recommendation;
  let decisionSummary;
  let companyProposedAmount;
  let offerSummary;

  if (requested <= aftermarket * 1.15) {
    recommendation = 'approve';
    decisionSummary = 'CLAIM APPROVED — within benchmark range.';
    companyProposedAmount = requested;
    offerSummary = `Benchmark $${aftermarket.toLocaleString()} — request $${requested.toLocaleString()} approved.`;
  } else if (overage >= 10000 || requested > aftermarket * 2) {
    recommendation = 'deny';
    decisionSummary = 'CLAIM DENIED — far exceeds benchmark.';
    companyProposedAmount = aftermarket;
    offerSummary = `Benchmark $${aftermarket.toLocaleString()}. Request $${requested.toLocaleString()} denied. Max $${aftermarket.toLocaleString()}.`;
  } else {
    recommendation = 'counter_offer';
    decisionSummary = 'COUNTER-OFFER — exceeds benchmark.';
    companyProposedAmount = aftermarket;
    offerSummary = `Benchmark $${aftermarket.toLocaleString()}. Counter-offer $${aftermarket.toLocaleString()}.`;
  }
  if (isHighLevel) offerSummary += ' (High-level estimate — no exact part code.)';

  return {
    recommendation,
    decisionSummary,
    companyProposedAmount,
    claimAmountRequested: requested,
    aftermarketValue: aftermarket,
    offerSummary,
    partInfo: part?.partCode ? { partCode: part.partCode, aftermarketValue: aftermarket } : null,
    _demo: true,
    _highLevel: isHighLevel,
  };
}

const DEMO_PARTS = {
  'NV-FB-2018': 950,
  'MB-FB-2021': 3200,
  'FD-MU-FB-2021': 3200,
  'PR-911-FB-2023': 8500,
  'HN-CRV-DR-2019': 1100,
  'TY-CAM-FB-2022': 2100,
  'BM-330-FB-2022': 4200,
};

function resolveDemoAftermarket({ partCode, damagedPart, vehicleMake, vehicleModel }) {
  const code = (partCode || '').trim().toUpperCase();
  if (code && DEMO_PARTS[code]) return { partCode: code, aftermarketValue: DEMO_PARTS[code] };

  const d = (damagedPart || '').toLowerCase();
  const make = (vehicleMake || '').toLowerCase();
  if (make.includes('mustang') && d.includes('bumper')) return { partCode: 'MB-FB-2021', aftermarketValue: 3200 };
  if (make.includes('porsche') && d.includes('bumper')) return { partCode: 'PR-911-FB-2023', aftermarketValue: 8500 };
  if (make.includes('nissan') && d.includes('bumper')) return { partCode: 'NV-FB-2018', aftermarketValue: 950 };
  if (make.includes('honda') && d.includes('door')) return { partCode: 'HN-CRV-DR-2019', aftermarketValue: 1100 };
  return { partCode: null, aftermarketValue: 0 };
}

/** Client-side evaluation when /api/claims/evaluate is unavailable */
export function evaluateDemoClaim(input) {
  const requested = Number(input.claimAmountRequested) || 0;
  if (!requested || requested <= 0) {
    return {
      recommendation: 'review',
      decisionSummary: 'Enter the claim amount to evaluate.',
      claimAmountRequested: 0,
      aftermarketValue: 0,
      offerSummary: 'Amount requested is required.',
      _demo: true,
    };
  }

  const part = resolveDemoAftermarket(input);
  if (part.aftermarketValue > 0) {
    return buildDemoEvalResult(requested, part.aftermarketValue, false, part);
  }

  const highLevel = estimateHighLevel(input.incidentType, input.damagedPart);
  return buildDemoEvalResult(requested, highLevel, true, null);
}
