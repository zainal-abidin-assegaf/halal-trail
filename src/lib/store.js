import { kvs, WhereConditions } from '@forge/kvs';

const MAT = 'mat:';
const PROD = 'prod:';
const ISSUE = 'issue:';
const SETTINGS = 'settings';
const LOG = 'log:';

async function listPrefix(prefix) {
  const out = [];
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
    if (cursor) q = q.cursor(cursor);
    const page = await q.getMany();
    out.push(...page.results.map((r) => r.value));
    cursor = page.nextCursor;
  } while (cursor);
  return out;
}

export function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export const listMaterials = async () => (await listPrefix(MAT)).sort((a, b) => a.name.localeCompare(b.name));
export const listProducts = async () => (await listPrefix(PROD)).sort((a, b) => a.name.localeCompare(b.name));
export const getMaterial = (id) => kvs.get(MAT + id);
export const getProduct = (id) => kvs.get(PROD + id);

function clean(str, max = 200) {
  return String(str ?? '').trim().slice(0, max);
}

export function validateMaterial(input) {
  const name = clean(input.name, 120);
  if (!name) throw new Error('Material name is required.');
  const certExpiry = clean(input.certExpiry, 10);
  if (certExpiry && !/^\d{4}-\d{2}-\d{2}$/.test(certExpiry)) throw new Error('Expiry date must be YYYY-MM-DD.');
  const riskOverride = ['prohibited', 'critical', 'low'].includes(input.riskOverride) ? input.riskOverride : '';
  return {
    name,
    supplier: clean(input.supplier, 120),
    category: clean(input.category, 60),
    certNumber: clean(input.certNumber, 80),
    certIssuer: clean(input.certIssuer, 80),
    certExpiry,
    docLink: /^https?:\/\//.test(clean(input.docLink, 500)) ? clean(input.docLink, 500) : '',
    riskOverride,
  };
}

export async function saveMaterial(input, actor) {
  const data = validateMaterial(input);
  const existing = input.id ? await getMaterial(input.id) : null;
  const id = existing?.id || newId('m');
  const history = [...(existing?.history || [])];
  const changed = !existing || ['certNumber', 'certIssuer', 'certExpiry'].some((k) => existing[k] !== data[k]);
  if (changed) {
    history.unshift({ at: new Date().toISOString(), by: actor || null, action: existing ? 'certificate updated' : 'created', certNumber: data.certNumber, certExpiry: data.certExpiry });
  }
  const record = { ...existing, ...data, id, updatedAt: new Date().toISOString(), history: history.slice(0, 20) };
  delete record.sample;
  await kvs.set(MAT + id, record);
  return record;
}

export async function deleteMaterial(id) {
  await kvs.delete(MAT + id);
  const products = await listProducts();
  for (const p of products) {
    if ((p.materialIds || []).includes(id)) {
      await kvs.set(PROD + p.id, { ...p, materialIds: p.materialIds.filter((x) => x !== id) });
    }
  }
}

export async function saveProduct(input) {
  const name = clean(input.name, 120);
  if (!name) throw new Error('Product name is required.');
  const existing = input.id ? await getProduct(input.id) : null;
  const id = existing?.id || newId('p');
  const materialIds = [...new Set((input.materialIds || []).map(String))].slice(0, 100);
  const record = { ...existing, id, name, sku: clean(input.sku, 40), materialIds, updatedAt: new Date().toISOString() };
  delete record.sample;
  await kvs.set(PROD + id, record);
  return record;
}

export const deleteProduct = (id) => kvs.delete(PROD + id);

export async function replaceAll({ materials, products }) {
  for (const m of await listPrefix(MAT)) await kvs.delete(MAT + m.id);
  for (const p of await listPrefix(PROD)) await kvs.delete(PROD + p.id);
  for (const m of materials) await kvs.set(MAT + m.id, m);
  for (const p of products) await kvs.set(PROD + p.id, p);
}

export const DEFAULT_SETTINGS = {
  projectKey: '',
  warnDays: 60,
  leadDays: 14,
  supervisorName: '',
  supervisorAccountId: '',
  teamAri: '',
  teamName: '',
  teamMembers: [],
  autoTasks: true,
};

export async function getSettings() {
  return { ...DEFAULT_SETTINGS, ...((await kvs.get(SETTINGS)) || {}) };
}

export async function saveSettings(input) {
  const cur = await getSettings();
  const next = { ...cur };
  if (input.projectKey !== undefined) next.projectKey = clean(input.projectKey, 20).toUpperCase();
  if (input.warnDays !== undefined) next.warnDays = Math.max(7, Math.min(365, parseInt(input.warnDays, 10) || 60));
  if (input.leadDays !== undefined) next.leadDays = Math.max(0, Math.min(120, parseInt(input.leadDays, 10) || 14));
  if (input.supervisorName !== undefined) next.supervisorName = clean(input.supervisorName, 80);
  if (input.supervisorAccountId !== undefined) next.supervisorAccountId = clean(input.supervisorAccountId, 128);
  if (input.teamAri !== undefined) next.teamAri = clean(input.teamAri, 300);
  if (input.teamName !== undefined) next.teamName = clean(input.teamName, 120);
  if (Array.isArray(input.teamMembers)) next.teamMembers = input.teamMembers.slice(0, 50).map((u) => ({ accountId: clean(u.accountId, 128), name: clean(u.name, 120) }));
  if (input.autoTasks !== undefined) next.autoTasks = !!input.autoTasks;
  await kvs.set(SETTINGS, next);
  return next;
}

// Jira task links: material -> issue and issue -> material
export async function linkTask(materialId, issueKey) {
  const m = await getMaterial(materialId);
  if (m) await kvs.set(MAT + materialId, { ...m, task: { key: issueKey, createdAt: new Date().toISOString() } });
  await kvs.set(ISSUE + issueKey, { materialId });
}

export async function unlinkTask(materialId, issueKey) {
  const m = await getMaterial(materialId);
  if (m && m.task?.key === issueKey) {
    const { task, ...rest } = m;
    await kvs.set(MAT + materialId, rest);
  }
}

export const getIssueLink = (issueKey) => kvs.get(ISSUE + issueKey);

// Small activity log for the dashboard
export async function log(entry) {
  const at = new Date().toISOString();
  await kvs.set(`${LOG}${at}`, { at, ...entry });
}

export async function recentLog(limit = 15) {
  const all = await listPrefix(LOG);
  all.sort((a, b) => b.at.localeCompare(a.at));
  for (const old of all.slice(100)) await kvs.delete(`${LOG}${old.at}`);
  return all.slice(0, limit);
}
