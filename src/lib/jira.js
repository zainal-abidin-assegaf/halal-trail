import api, { route } from '@forge/api';

// asUser for anything a person triggers (respects their Jira permissions),
// asApp only for the daily scheduled scan.
export function jira(as = 'user') {
  const client = as === 'app' ? api.asApp() : api.asUser();
  return async function call(path, options = {}) {
    const res = await client.requestJira(path, {
      ...options,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
    if (res.status === 204) return null;
    const text = await res.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    if (!res.ok) {
      const msg = body?.errorMessages?.join(' ') || Object.values(body?.errors || {}).join(' ') || `Jira returned ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return body;
  };
}

const safe = (v) => String(v || '').replace(/[^A-Za-z0-9:_-]/g, '');

export async function listProjects(as) {
  const body = await jira(as)(route`/rest/api/3/project/search?maxResults=50&orderBy=name`);
  return (body?.values || []).map((p) => ({ key: p.key, name: p.name, id: p.id }));
}

export async function getProject(key, as) {
  return jira(as)(route`/rest/api/3/project/${key}`);
}

async function taskTypeId(projectKey, as) {
  const body = await jira(as)(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes?maxResults=50`);
  const types = (body?.issueTypes || body?.values || []).filter((t) => !t.subtask);
  const preferred = types.find((t) => /^task$/i.test(t.name)) || types.find((t) => /^tugas$/i.test(t.name)) || types[0];
  if (!preferred) throw new Error(`No issue type available in project ${projectKey}.`);
  return preferred.id;
}

const t = (text, marks) => (marks ? { type: 'text', text, marks } : { type: 'text', text });
const p = (...content) => ({ type: 'paragraph', content });
const bullets = (items) => ({
  type: 'bulletList',
  content: items.map((i) => ({ type: 'listItem', content: [p(t(i))] })),
});

export function taskDescription({ material, status, products, supervisorName }) {
  const content = [
    p(t('Halal Trail found a material that puts halal status at risk.', [{ type: 'strong' }])),
    p(t('Material: ', [{ type: 'strong' }]), t(`${material.name}${material.supplier ? ` (supplier: ${material.supplier})` : ''}`)),
    p(t('Problem: ', [{ type: 'strong' }]), t(status.label + (status.daysLeft !== null && status.daysLeft !== undefined ? ` (${status.daysLeft < 0 ? `${-status.daysLeft} days ago` : `${status.daysLeft} days left`})` : ''))),
  ];
  if (material.certNumber) content.push(p(t('Current certificate: ', [{ type: 'strong' }]), t(`${material.certNumber} · ${material.certIssuer || 'issuer not set'} · expires ${material.certExpiry}`)));
  if (products.length) {
    content.push(p(t(`Products affected (${products.length}):`, [{ type: 'strong' }])));
    content.push(bullets(products));
  }
  const todo =
    status.status === 'prohibited'
      ? ['Stop using this material in production.', 'Choose a halal-certified replacement and update the formula.', 'Record the new material in Halal Trail.']
      : status.status === 'missing'
        ? ['Ask the supplier for a valid halal certificate.', 'Or switch to a certified alternative.', 'Record the certificate in the Halal Trail panel on this issue.']
        : ['Ask the supplier for the renewed halal certificate.', 'Check the issuer is recognised by BPJPH.', 'Record the new number and expiry date in the Halal Trail panel on this issue.'];
  content.push(p(t('To do:', [{ type: 'strong' }])));
  content.push(bullets(todo));
  if (supervisorName) content.push(p(t(`Halal Supervisor: ${supervisorName}`, [{ type: 'em' }])));
  return { type: 'doc', version: 1, content };
}

export function taskSummary(material, status) {
  const verb = { prohibited: 'Replace prohibited material', expired: 'Renew expired halal certificate', missing: 'Get halal certificate', expiring: 'Renew halal certificate' }[status.status];
  const when = status.status === 'expiring' ? ` (expires ${material.certExpiry})` : status.status === 'expired' ? ` (expired ${material.certExpiry})` : '';
  return `[Halal] ${verb}: ${material.name}${when}`.slice(0, 250);
}

export async function createTask({ projectKey, summary, description, dueDate, assigneeId, as }) {
  const call = jira(as);
  const issuetypeId = await taskTypeId(projectKey, as);
  const fields = {
    project: { key: projectKey },
    issuetype: { id: issuetypeId },
    summary,
    description,
    labels: ['halal-trail'],
  };
  if (dueDate) fields.duedate = dueDate;
  if (assigneeId) fields.assignee = { accountId: assigneeId };
  try {
    return await call(route`/rest/api/3/issue`, { method: 'POST', body: JSON.stringify({ fields }) });
  } catch (e) {
    // Some projects hide the due date or assignee field on create; retry with the basics.
    if (e.status === 400) {
      delete fields.duedate;
      delete fields.assignee;
      return call(route`/rest/api/3/issue`, { method: 'POST', body: JSON.stringify({ fields }) });
    }
    throw e;
  }
}

export async function getIssue(key, as) {
  try {
    return await jira(as)(route`/rest/api/3/issue/${key}?fields=summary,status,assignee,labels,project`);
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

export async function isOpen(key, as) {
  const issue = await getIssue(key, as);
  return !!issue && issue.fields?.status?.statusCategory?.key !== 'done';
}

export async function countOpenTasks(projectKey, as) {
  if (!projectKey) return 0;
  const body = await jira(as)(route`/rest/api/3/search/approximate-count`, {
    method: 'POST',
    body: JSON.stringify({ jql: `project = "${safe(projectKey)}" AND labels = "halal-trail" AND statusCategory != Done` }),
  });
  return body?.count ?? 0;
}

export async function comment(key, text, as) {
  return jira(as)(route`/rest/api/3/issue/${key}/comment`, {
    method: 'POST',
    body: JSON.stringify({ body: { type: 'doc', version: 1, content: [p(t(text))] } }),
  });
}

export async function closeIssue(key, as) {
  const call = jira(as);
  const body = await call(route`/rest/api/3/issue/${key}/transitions`);
  const done = (body?.transitions || []).find((tr) => tr.to?.statusCategory?.key === 'done');
  if (!done) return false;
  await call(route`/rest/api/3/issue/${key}/transitions`, { method: 'POST', body: JSON.stringify({ transition: { id: done.id } }) });
  return true;
}

export async function getMyself(as) {
  return jira(as)(route`/rest/api/3/myself`);
}

export async function countAssigned(accountId, projectKey) {
  const body = await jira('user')(route`/rest/api/3/search/approximate-count`, {
    method: 'POST',
    body: JSON.stringify({ jql: `assignee = "${safe(accountId)}" AND statusCategory != Done${projectKey ? ` AND project = "${safe(projectKey)}"` : ''}` }),
  });
  return body?.count ?? 0;
}
