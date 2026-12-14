// Pure compliance logic: material and product status, overview, audit readiness.
import { assessIngredient } from './knowledge.js';

const DAY = 24 * 60 * 60 * 1000;

export function toDay(value) {
  if (!value) return null;
  const d = new Date(`${String(value).slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function isoDay(date) {
  return new Date(date).toISOString().slice(0, 10);
}

export function daysUntil(dateStr, today = new Date()) {
  const d = toDay(dateStr);
  if (!d) return null;
  return Math.round((d.getTime() - toDay(isoDay(today)).getTime()) / DAY);
}

export const STATUS_ORDER = { prohibited: 5, expired: 4, missing: 3, expiring: 2, valid: 0, exempt: 0 };

export const STATUS_LABEL = {
  prohibited: 'Not halal',
  expired: 'Certificate expired',
  missing: 'Certificate missing',
  expiring: 'Expiring soon',
  valid: 'Certified',
  exempt: 'No certificate needed',
};

/**
 * The risk class of a material: from the user's override, or from the built-in rules.
 */
export function materialRisk(material) {
  if (material.riskOverride && ['prohibited', 'critical', 'low'].includes(material.riskOverride)) {
    return { level: material.riskOverride, source: 'manual', reasons: [] };
  }
  const a = assessIngredient(`${material.name} ${material.category || ''}`);
  const level = a.level === 'unknown' ? 'critical' : a.level; // unknown materials are treated as critical
  return { level, source: a.level === 'unknown' ? 'default' : 'rules', reasons: a.matches.map((m) => m.why) };
}

/**
 * Status of one material on a given day.
 */
export function materialStatus(material, { today = new Date(), warnDays = 60 } = {}) {
  const risk = materialRisk(material);
  const days = daysUntil(material.certExpiry, today);
  let status;
  if (risk.level === 'prohibited') status = 'prohibited';
  else if (!material.certNumber || !material.certExpiry) status = risk.level === 'low' ? 'exempt' : 'missing';
  else if (days < 0) status = 'expired';
  else if (days <= warnDays) status = 'expiring';
  else status = 'valid';
  return { status, label: STATUS_LABEL[status], risk, daysLeft: days };
}

function worst(statuses) {
  return statuses.reduce((acc, s) => (STATUS_ORDER[s] > STATUS_ORDER[acc] ? s : acc), 'valid');
}

/**
 * Status of a product = the worst status of its materials.
 */
export function productStatus(product, materialsById, opts) {
  const parts = (product.materialIds || []).map((id) => {
    const m = materialsById[id];
    if (!m) return { id, name: '(deleted material)', status: 'missing' };
    return { id, name: m.name, supplier: m.supplier, ...materialStatus(m, opts) };
  });
  const status = parts.length ? worst(parts.map((p) => p.status)) : 'missing';
  const blockers = parts.filter((p) => STATUS_ORDER[p.status] >= STATUS_ORDER.missing);
  const warnings = parts.filter((p) => p.status === 'expiring');
  const level = status === 'prohibited' || status === 'expired' || status === 'missing' ? 'at-risk' : status === 'expiring' ? 'watch' : 'ok';
  return { id: product.id, name: product.name, status, level, parts, blockers, warnings };
}

export function productsUsing(materialId, products) {
  return products.filter((p) => (p.materialIds || []).includes(materialId));
}

/**
 * Overview across all data.
 */
export function overview({ materials, products, today = new Date(), warnDays = 60 }) {
  const byId = Object.fromEntries(materials.map((m) => [m.id, m]));
  const opts = { today, warnDays };
  const mats = materials.map((m) => ({ ...m, ...materialStatus(m, opts), usedIn: productsUsing(m.id, products).map((p) => p.name) }));
  const prods = products.map((p) => productStatus(p, byId, opts));
  const count = (arr, key, val) => arr.filter((x) => x[key] === val).length;
  const upcoming = mats
    .filter((m) => m.daysLeft !== null && m.status !== 'exempt')
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 10);
  return {
    materials: mats,
    products: prods,
    totals: {
      materials: mats.length,
      products: prods.length,
      productsOk: count(prods, 'level', 'ok'),
      productsWatch: count(prods, 'level', 'watch'),
      productsAtRisk: count(prods, 'level', 'at-risk'),
      expired: count(mats, 'status', 'expired'),
      expiring: count(mats, 'status', 'expiring'),
      missing: count(mats, 'status', 'missing'),
      prohibited: count(mats, 'status', 'prohibited'),
    },
    upcoming,
  };
}

/**
 * Materials that need a Jira task (expired, expiring, missing or prohibited).
 */
export function materialsNeedingAction(materials, opts) {
  return materials
    .map((m) => ({ material: m, ...materialStatus(m, opts) }))
    .filter((x) => ['expired', 'expiring', 'missing', 'prohibited'].includes(x.status));
}

/**
 * A readiness check for an internal halal audit, loosely following the
 * Indonesian Halal Product Assurance System (SJPH) criteria.
 */
export function auditReadiness({ materials, products, settings = {}, openTasks = 0, today = new Date(), warnDays = 60 }) {
  const ov = overview({ materials, products, today, warnDays });
  const checks = [];
  const add = (id, title, ok, detail) => checks.push({ id, title, ok, detail });
  add('supervisor', 'A Halal Supervisor (Penyelia Halal) is named', !!settings.supervisorName, settings.supervisorName ? settings.supervisorName : 'Add the supervisor in Settings.');
  add('materials-listed', 'All materials are listed', ov.totals.materials > 0, `${ov.totals.materials} materials recorded.`);
  const critical = ov.materials.filter((m) => m.risk.level !== 'low');
  const certified = critical.filter((m) => m.status === 'valid' || m.status === 'expiring');
  add('critical-certified', 'Every critical material has a valid halal certificate', certified.length === critical.length, `${certified.length} of ${critical.length} critical materials are certified.`);
  add('no-prohibited', 'No prohibited material is used', ov.totals.prohibited === 0, ov.totals.prohibited ? `${ov.totals.prohibited} prohibited material(s) found.` : 'None found.');
  const mapped = ov.products.filter((p) => p.parts.length > 0).length;
  add('products-mapped', 'Every product lists its materials', ov.totals.products > 0 && mapped === ov.totals.products, `${mapped} of ${ov.totals.products} products have a material list.`);
  add('no-expiring-unhandled', 'Expiring certificates have a renewal task', ov.totals.expiring + ov.totals.expired === 0 || openTasks >= ov.totals.expiring + ov.totals.expired, `${ov.totals.expiring + ov.totals.expired} certificate(s) need renewal, ${openTasks} open task(s).`);
  const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  return { score, checks, totals: ov.totals, atRisk: ov.products.filter((p) => p.level === 'at-risk').map((p) => ({ name: p.name, blockers: p.blockers.map((b) => `${b.name}: ${b.label}`) })) };
}

/**
 * Find records by a fuzzy name.
 */
export function findByName(list, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const exact = list.filter((x) => x.name.toLowerCase() === q);
  if (exact.length) return exact;
  return list.filter((x) => x.name.toLowerCase().includes(q) || q.includes(x.name.toLowerCase()));
}
