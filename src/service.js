// Shared business operations used by the Jira UI, Rovo actions, MCP tools and the daily scan.
import * as store from './lib/store.js';
import * as jira from './lib/jira.js';
import { overview, materialStatus, productStatus, productsUsing, materialsNeedingAction, auditReadiness, findByName, isoDay, daysUntil } from './lib/compliance.js';
import { assessIngredientList } from './lib/knowledge.js';
import { pickAssignee } from './lib/twg.js';
import { sampleData } from './lib/sample.js';

const plusDays = (days) => isoDay(new Date(Date.now() + days * 86400000));

export async function loadAll() {
  const [materials, products, settings] = await Promise.all([store.listMaterials(), store.listProducts(), store.getSettings()]);
  return { materials, products, settings };
}

export async function dashboard() {
  const { materials, products, settings } = await loadAll();
  const ov = overview({ materials, products, warnDays: settings.warnDays });
  const activity = await store.recentLog(10);
  return { ...ov, settings, activity, today: isoDay(new Date()) };
}

export async function loadSample(actor) {
  await store.replaceAll(sampleData());
  await store.log({ type: 'sample', text: 'Sample bakery data loaded', by: actor });
  return dashboard();
}

export function checkIngredients(text) {
  return assessIngredientList(text);
}

function resolveOne(list, query, what) {
  const found = findByName(list, query);
  if (!found.length) throw new Error(`No ${what} matches "${query}". Known ${what}s: ${list.map((x) => x.name).join(', ') || 'none yet'}.`);
  return found[0];
}

export async function productReport(name) {
  const { materials, products, settings } = await loadAll();
  const product = resolveOne(products, name, 'product');
  const byId = Object.fromEntries(materials.map((m) => [m.id, m]));
  return productStatus(product, byId, { warnDays: settings.warnDays });
}

export async function materialImpact(name) {
  const { materials, products, settings } = await loadAll();
  const material = resolveOne(materials, name, 'material');
  const st = materialStatus(material, { warnDays: settings.warnDays });
  const usedIn = productsUsing(material.id, products).map((p) => p.name);
  return {
    material: { name: material.name, supplier: material.supplier, certNumber: material.certNumber, certIssuer: material.certIssuer, certExpiry: material.certExpiry, task: material.task?.key || null },
    status: st.label,
    daysLeft: st.daysLeft,
    risk: st.risk.level,
    reasons: st.risk.reasons,
    usedIn,
    impact: usedIn.length ? `${usedIn.length} product(s) depend on this material.` : 'No product uses this material yet.',
  };
}

export async function expiring(days) {
  const { materials, products, settings } = await loadAll();
  const window = Math.max(1, Math.min(730, parseInt(days, 10) || settings.warnDays));
  return materials
    .map((m) => ({ m, st: materialStatus(m, { warnDays: window }) }))
    .filter(({ st }) => ['expired', 'expiring', 'missing', 'prohibited'].includes(st.status))
    .sort((a, b) => (a.st.daysLeft ?? -9999) - (b.st.daysLeft ?? -9999))
    .map(({ m, st }) => ({
      material: m.name,
      supplier: m.supplier,
      status: st.label,
      expiry: m.certExpiry || null,
      daysLeft: st.daysLeft,
      usedIn: productsUsing(m.id, products).map((p) => p.name),
      task: m.task?.key || null,
    }));
}

export async function auditReport(as = 'user') {
  const { materials, products, settings } = await loadAll();
  let openTasks = 0;
  try {
    openTasks = await jira.countOpenTasks(settings.projectKey, as);
  } catch {
    openTasks = 0;
  }
  return auditReadiness({ materials, products, settings, openTasks, warnDays: settings.warnDays });
}

function dueDateFor(material, status, leadDays) {
  if (status.status === 'expiring') {
    const d = daysUntil(material.certExpiry) - leadDays;
    return d > 1 ? plusDays(d) : plusDays(2);
  }
  return plusDays(status.status === 'expired' ? 2 : 7);
}

async function chooseAssignee(settings, as) {
  if (settings.teamMembers?.length) {
    const loads = {};
    if (as === 'user') {
      for (const u of settings.teamMembers.slice(0, 10)) {
        try {
          loads[u.accountId] = await jira.countAssigned(u.accountId, settings.projectKey);
        } catch {
          loads[u.accountId] = 0;
        }
      }
    }
    const pick = pickAssignee(settings.teamMembers, loads);
    if (pick) return { ...pick, via: `Teamwork Graph team "${settings.teamName}"` };
  }
  if (settings.supervisorAccountId) return { accountId: settings.supervisorAccountId, name: settings.supervisorName, via: 'Halal Supervisor' };
  return null;
}

/**
 * Create one Jira task per material at risk, skipping materials that already have an open task.
 */
export async function createRenewalTasks({ as = 'user', actor = null } = {}) {
  const { materials, products, settings } = await loadAll();
  if (!settings.projectKey) throw new Error('Choose a Jira project for halal tasks first (Settings tab).');
  const needing = materialsNeedingAction(materials, { warnDays: settings.warnDays });
  const created = [];
  const skipped = [];
  const failed = [];
  for (const { material, ...status } of needing) {
    try {
      if (material.task?.key && (await jira.isOpen(material.task.key, as))) {
        skipped.push({ material: material.name, task: material.task.key, reason: 'already has an open task' });
        continue;
      }
      const assignee = await chooseAssignee(settings, as);
      const usedIn = productsUsing(material.id, products).map((p) => p.name);
      const issue = await jira.createTask({
        projectKey: settings.projectKey,
        summary: jira.taskSummary(material, status),
        description: jira.taskDescription({ material, status, products: usedIn, supervisorName: settings.supervisorName }),
        dueDate: dueDateFor(material, status, settings.leadDays),
        assigneeId: assignee?.accountId,
        as,
      });
      await store.linkTask(material.id, issue.key);
      created.push({ material: material.name, task: issue.key, status: status.label, assignee: assignee?.name || null, assignedVia: assignee?.via || null });
    } catch (e) {
      failed.push({ material: material.name, error: e.message });
    }
  }
  if (created.length) await store.log({ type: 'tasks', text: `Created ${created.length} Jira task(s): ${created.map((c) => c.task).join(', ')}`, by: actor });
  return { created, skipped, failed, project: settings.projectKey };
}

/**
 * Record a renewed (or first) certificate for a material. If the material has an
 * open Jira task, comment on it and move it to Done.
 */
export async function recordCertificate({ materialId, materialName, certNumber, certIssuer, certExpiry, actor = null, as = 'user' }) {
  const { materials, settings } = await loadAll();
  const material = materialId ? materials.find((m) => m.id === materialId) : resolveOne(materials, materialName, 'material');
  if (!material) throw new Error('Material not found.');
  if (!certNumber) throw new Error('Certificate number is required.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(certExpiry || ''))) throw new Error('Expiry date must be YYYY-MM-DD.');
  if (daysUntil(certExpiry) < 0) throw new Error('That expiry date is already in the past.');
  const saved = await store.saveMaterial({ ...material, certNumber, certIssuer: certIssuer || material.certIssuer, certExpiry }, actor);
  const st = materialStatus(saved, { warnDays: settings.warnDays });
  let taskClosed = null;
  if (material.task?.key) {
    try {
      await jira.comment(material.task.key, `Halal Trail: new certificate recorded for ${saved.name}: ${certNumber} (${saved.certIssuer || 'issuer not set'}), valid until ${certExpiry}. Status is now "${st.label}".`, as);
      const closed = st.status === 'valid' ? await jira.closeIssue(material.task.key, as) : false;
      taskClosed = { key: material.task.key, closed };
      if (closed) await store.unlinkTask(material.id, material.task.key);
    } catch (e) {
      taskClosed = { key: material.task.key, closed: false, error: e.message };
    }
  }
  await store.log({ type: 'certificate', text: `Certificate for ${saved.name} updated (valid until ${certExpiry})`, by: actor });
  return { material: saved.name, status: st.label, daysLeft: st.daysLeft, task: taskClosed };
}

/**
 * Data for the Jira issue panel.
 */
export async function issueContext(issueKey) {
  const link = await store.getIssueLink(issueKey);
  if (!link) return { linked: false };
  const { materials, products, settings } = await loadAll();
  const material = materials.find((m) => m.id === link.materialId);
  if (!material) return { linked: false };
  const st = materialStatus(material, { warnDays: settings.warnDays });
  return {
    linked: true,
    material,
    status: st,
    usedIn: productsUsing(material.id, products).map((p) => p.name),
  };
}
