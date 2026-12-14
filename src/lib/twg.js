// Teamwork Graph: find the team that owns the halal project and its members,
// so renewal tasks go to real people on the Halal team.
import api from '@forge/api';

const Q_TEAMS_BY_SPACE = `query halaltrail_teamsBySpace($spaceAri: ID!) {
  atlassianTeamsBySpace(spaceAri: $spaceAri, first: 25) {
    edges { node { __typename ... on AtlassianTeam { id displayName } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

const Q_USER_TEAMS = `query halaltrail_userInTeams($userId: ID!) {
  atlassianUserInTeams(userId: $userId, first: 25) {
    edges { node { __typename ... on AtlassianTeam { id displayName } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

const Q_TEAM_MEMBERS = `query halaltrail_teamMembers($teamAri: ID!, $after: String) {
  atlassianTeamMembers(teamAri: $teamAri, first: 25, after: $after) {
    edges { node { __typename ... on AtlassianUser { id accountId name } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

async function graph(query, variables, operationName) {
  const res = await api.asUser().requestTeamworkGraph(query, variables, operationName);
  const body = await res.json();
  // A 200 response can still carry errors, so check both.
  if (!res.ok || body.errors?.length) {
    const msg = body.errors?.map((e) => e.message).join('; ') || `Teamwork Graph returned ${res.status}`;
    throw new Error(msg);
  }
  return body.data;
}

const nodes = (conn) => (conn?.edges || []).map((e) => e.node).filter(Boolean);

export const spaceAri = (cloudId, projectId) => `ari:cloud:jira:${cloudId}:project/${projectId}`;
export const userAri = (accountId) => `ari:cloud:identity::user/${accountId}`;

export async function teamsForProject(cloudId, projectId) {
  const data = await graph(Q_TEAMS_BY_SPACE, { spaceAri: spaceAri(cloudId, projectId) }, 'halaltrail_teamsBySpace');
  return nodes(data?.atlassianTeamsBySpace).filter((n) => n.id).map((n) => ({ id: n.id, name: n.displayName }));
}

export async function teamsForUser(accountId) {
  const data = await graph(Q_USER_TEAMS, { userId: userAri(accountId) }, 'halaltrail_userInTeams');
  return nodes(data?.atlassianUserInTeams).filter((n) => n.id).map((n) => ({ id: n.id, name: n.displayName }));
}

export async function teamMembers(teamAri) {
  const out = [];
  let after = null;
  for (let page = 0; page < 4; page += 1) {
    const data = await graph(Q_TEAM_MEMBERS, { teamAri, after }, 'halaltrail_teamMembers');
    const conn = data?.atlassianTeamMembers;
    for (const n of nodes(conn)) {
      const accountId = n.accountId || String(n.id || '').split('/').pop();
      if (accountId) out.push({ accountId, name: n.name || accountId });
    }
    if (!conn?.pageInfo?.hasNextPage) break;
    after = conn.pageInfo.endCursor;
  }
  return out;
}

/**
 * Suggest teams for the halal project: teams linked to the Jira space first,
 * then the current user's own teams. Teams with "halal", "quality" or "QA" in
 * the name are ranked first.
 */
export async function suggestTeams({ cloudId, projectId, accountId }) {
  const seen = new Map();
  const errors = [];
  try {
    for (const t of await teamsForProject(cloudId, projectId)) seen.set(t.id, { ...t, source: 'linked to project' });
  } catch (e) {
    errors.push(e.message);
  }
  try {
    for (const t of await teamsForUser(accountId)) if (!seen.has(t.id)) seen.set(t.id, { ...t, source: 'your team' });
  } catch (e) {
    errors.push(e.message);
  }
  const rank = (t) => (/halal/i.test(t.name) ? 0 : /quality|qa|qc|mutu/i.test(t.name) ? 1 : t.source === 'linked to project' ? 2 : 3);
  const teams = [...seen.values()].sort((a, b) => rank(a) - rank(b));
  return { teams, errors };
}

/**
 * Pick the team member with the fewest open halal tasks.
 */
export function pickAssignee(members, loads) {
  if (!members?.length) return null;
  return [...members].sort((a, b) => (loads[a.accountId] ?? 0) - (loads[b.accountId] ?? 0))[0];
}
