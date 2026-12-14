import Resolver from '@forge/resolver';
import { route } from '@forge/api';
import * as svc from './service.js';
import * as store from './lib/store.js';
import * as jira from './lib/jira.js';
import * as twg from './lib/twg.js';
import { ISSUERS } from './lib/knowledge.js';

// ---------------------------------------------------------------------------
// UI resolvers (Jira global page and issue panel)
// ---------------------------------------------------------------------------
const resolver = new Resolver();

const wrap = (fn) => async (req) => {
  try {
    return { ok: true, data: await fn(req.payload || {}, req.context || {}) };
  } catch (e) {
    console.error(e);
    return { ok: false, error: e.message || String(e) };
  }
};

resolver.define('dashboard', wrap(() => svc.dashboard()));
resolver.define('issuers', wrap(() => ISSUERS));
resolver.define('loadSample', wrap((_, ctx) => svc.loadSample(ctx.accountId)));
resolver.define('saveMaterial', wrap(async (p, ctx) => {
  const m = await store.saveMaterial(p.material || {}, ctx.accountId);
  await store.log({ type: 'material', text: `Material "${m.name}" saved`, by: ctx.accountId });
  return m;
}));
resolver.define('deleteMaterial', wrap((p) => store.deleteMaterial(p.id)));
resolver.define('saveProduct', wrap(async (p, ctx) => {
  const prod = await store.saveProduct(p.product || {});
  await store.log({ type: 'product', text: `Product "${prod.name}" saved`, by: ctx.accountId });
  return prod;
}));
resolver.define('deleteProduct', wrap((p) => store.deleteProduct(p.id)));
resolver.define('checkIngredients', wrap((p) => svc.checkIngredients(p.text || '')));
resolver.define('createTasks', wrap((_, ctx) => svc.createRenewalTasks({ as: 'user', actor: ctx.accountId })));
resolver.define('audit', wrap(() => svc.auditReport('user')));
resolver.define('recordCertificate', wrap((p, ctx) => svc.recordCertificate({ ...p, actor: ctx.accountId })));
resolver.define('issueContext', wrap((p, ctx) => svc.issueContext(p.issueKey || ctx.extension?.issue?.key)));

resolver.define('settings', wrap(async () => {
  const [settings, projects] = await Promise.all([store.getSettings(), jira.listProjects('user').catch(() => [])]);
  return { settings, projects };
}));
resolver.define('saveSettings', wrap(async (p) => {
  const input = { ...(p.settings || {}) };
  if (input.projectKey && !/^[A-Z][A-Z0-9_]{0,19}$/i.test(input.projectKey)) throw new Error('Invalid project key.');
  if (input.supervisorAccountId) {
    try {
      const u = await jira.jira('user')(route`/rest/api/3/user?accountId=${input.supervisorAccountId}`);
      input.supervisorName = u?.displayName || input.supervisorName;
    } catch {
      /* keep name as typed */
    }
  }
  return store.saveSettings(input);
}));

// Teamwork Graph: list candidate teams, then save a team and its members.
resolver.define('suggestTeams', wrap(async (_, ctx) => {
  const settings = await store.getSettings();
  if (!settings.projectKey) throw new Error('Choose the Jira project first.');
  const project = await jira.getProject(settings.projectKey, 'user');
  return twg.suggestTeams({ cloudId: ctx.cloudId, projectId: project.id, accountId: ctx.accountId });
}));
resolver.define('useTeam', wrap(async (p) => {
  const members = await twg.teamMembers(p.teamAri);
  return store.saveSettings({ teamAri: p.teamAri, teamName: p.teamName, teamMembers: members });
}));
resolver.define('clearTeam', wrap(() => store.saveSettings({ teamAri: '', teamName: '', teamMembers: [] })));

export const handler = resolver.getDefinitions();

// ---------------------------------------------------------------------------
// Rovo actions and MCP tools (same functions)
// ---------------------------------------------------------------------------
const action = (fn) => async (payload = {}, context = {}) => {
  try {
    return await fn(payload, context);
  } catch (e) {
    console.error(e);
    return { error: e.message || String(e) };
  }
};

const accountOf = (payload, context) => context?.principal?.accountId || context?.accountId || payload?.context?.accountId || null;

export const checkIngredientsAction = action(async (p) => {
  if (!p.ingredients) return { error: 'Please give the ingredient list as text.' };
  const r = svc.checkIngredients(p.ingredients);
  return {
    verdict: r.verdict,
    summary: r.summary,
    ingredients: r.items.map((i) => ({ ingredient: i.name, risk: i.level, why: i.matches.map((m) => m.why), askSupplier: [...new Set(i.matches.map((m) => m.ask).filter(Boolean))] })),
    note: 'Screening only. The Halal Supervisor and the certification body make the final decision.',
  };
});

export const overviewAction = action(async () => {
  const d = await svc.dashboard();
  return {
    totals: d.totals,
    productsAtRisk: d.products.filter((p) => p.level !== 'ok').map((p) => ({ product: p.name, status: p.status, blockers: p.blockers.map((b) => `${b.name}: ${b.label}`), warnings: p.warnings.map((w) => `${w.name}: expires in ${w.daysLeft} days`) })),
    nextExpiries: d.upcoming.slice(0, 5).map((m) => ({ material: m.name, expiry: m.certExpiry, daysLeft: m.daysLeft, status: m.label })),
    jiraProject: d.settings.projectKey || 'not set',
  };
});

export const productAction = action(async (p) => {
  const r = await svc.productReport(p.product);
  return {
    product: r.name,
    status: r.status,
    level: r.level,
    materials: r.parts.map((x) => ({ material: x.name, supplier: x.supplier, status: x.label, daysLeft: x.daysLeft })),
    blockers: r.blockers.map((b) => `${b.name}: ${b.label}`),
  };
});

export const materialImpactAction = action(async (p) => svc.materialImpact(p.material));

export const expiringAction = action(async (p) => ({ items: await svc.expiring(p.days) }));

export const auditAction = action(async () => svc.auditReport('user'));

export const createTasksAction = action(async (p, ctx) => svc.createRenewalTasks({ as: 'user', actor: accountOf(p, ctx) }));

export const recordCertificateAction = action(async (p, ctx) =>
  svc.recordCertificate({ materialName: p.material, certNumber: p.certificateNumber, certIssuer: p.issuer, certExpiry: p.expiryDate, actor: accountOf(p, ctx) }),
);

// ---------------------------------------------------------------------------
// Daily scan (scheduled trigger)
// ---------------------------------------------------------------------------
export const dailyScan = async () => {
  try {
    const settings = await store.getSettings();
    if (!settings.autoTasks || !settings.projectKey) return { statusCode: 204 };
    const r = await svc.createRenewalTasks({ as: 'app', actor: 'daily scan' });
    console.log(`Daily scan: ${r.created.length} created, ${r.skipped.length} skipped, ${r.failed.length} failed`);
  } catch (e) {
    console.error('Daily scan failed', e);
  }
  return { statusCode: 200 };
};
