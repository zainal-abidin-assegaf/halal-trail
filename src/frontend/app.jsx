import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  ButtonGroup,
  DatePicker,
  DynamicTable,
  EmptyState,
  Heading,
  Inline,
  Label,
  Link,
  LoadingButton,
  Lozenge,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  ProgressBar,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  TextArea,
  Textfield,
  Toggle,
  UserPicker,
  xcss,
} from '@forge/react';
import { call, StatusLozenge, LevelLozenge, RiskLozenge, daysText } from './common.jsx';

const tile = xcss({
  padding: 'space.200',
  borderRadius: 'border.radius.200',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  minWidth: '150px',
});

const Stat = ({ label, value, tone }) => (
  <Box xcss={tile}>
    <Stack space="space.050">
      <Text size="small">{label}</Text>
      <Heading size="large">{String(value)}</Heading>
      {tone ? <Lozenge appearance={tone.appearance}>{tone.text}</Lozenge> : null}
    </Stack>
  </Box>
);

const Err = ({ error }) => (error ? <SectionMessage appearance="error" title="Something went wrong"><Text>{error}</Text></SectionMessage> : null);

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------
const Overview = ({ data, reload, goTo }) => {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const t = data.totals;

  const createTasks = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await call('createTasks'));
      await reload();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };

  if (!t.materials) {
    return (
      <EmptyState
        header="Start your halal trail"
        description="Add your raw materials and products, or load a sample bakery to see how Halal Trail works."
        primaryAction={<Button appearance="primary" onClick={() => goTo(5)}>Load sample or set up</Button>}
        secondaryAction={<Button onClick={() => goTo(1)}>Add materials</Button>}
      />
    );
  }

  return (
    <Stack space="space.300">
      <Inline space="space.200" shouldWrap>
        <Stat label="Products halal OK" value={`${t.productsOk} / ${t.products}`} />
        <Stat label="Products at risk" value={t.productsAtRisk} tone={t.productsAtRisk ? { appearance: 'removed', text: 'Act now' } : { appearance: 'success', text: 'None' }} />
        <Stat label="Certificates expiring" value={t.expiring} tone={t.expiring ? { appearance: 'moved', text: `within ${data.settings.warnDays} days` } : null} />
        <Stat label="Expired or missing" value={t.expired + t.missing} />
        <Stat label="Prohibited materials" value={t.prohibited} />
      </Inline>

      <Inline space="space.100" alignBlock="center">
        <LoadingButton appearance="primary" isLoading={busy} onClick={createTasks}>
          Create Jira tasks for every risk
        </LoadingButton>
        <Text>{data.settings.projectKey ? `Tasks go to project ${data.settings.projectKey}.` : 'Choose a Jira project in Settings first.'}</Text>
      </Inline>
      <Err error={error} />
      {result ? (
        <SectionMessage appearance={result.failed.length ? 'warning' : 'success'} title={`${result.created.length} task(s) created, ${result.skipped.length} already tracked`}>
          <Stack space="space.050">
            {result.created.map((c) => (
              <Text key={c.task}>
                <Link href={`/browse/${c.task}`}>{c.task}</Link> {c.material}: {c.status}
                {c.assignee ? ` → ${c.assignee}${c.assignedVia ? ` (${c.assignedVia})` : ''}` : ''}
              </Text>
            ))}
            {result.failed.map((f) => (
              <Text key={f.material}>Could not create task for {f.material}: {f.error}</Text>
            ))}
          </Stack>
        </SectionMessage>
      ) : null}

      <Heading size="small">Products</Heading>
      <DynamicTable
        head={{ cells: [{ key: 'p', content: 'Product' }, { key: 's', content: 'Halal status' }, { key: 'w', content: 'Why' }] }}
        rows={data.products.map((p) => ({
          key: p.id,
          cells: [
            { key: 'p', content: p.name },
            { key: 's', content: <LevelLozenge level={p.level} /> },
            {
              key: 'w',
              content: p.blockers.length || p.warnings.length ? (
                <Stack space="space.025">
                  {[...p.blockers, ...p.warnings].map((b) => (
                    <Text key={b.id}>
                      {b.name}: {b.label}
                      {b.status === 'expiring' ? ` (${daysText(b.daysLeft)})` : ''}
                    </Text>
                  ))}
                </Stack>
              ) : (
                'All materials certified'
              ),
            },
          ],
        }))}
      />

      <Heading size="small">Next certificate expiries</Heading>
      <DynamicTable
        head={{ cells: [{ key: 'm', content: 'Material' }, { key: 'e', content: 'Expires' }, { key: 's', content: 'Status' }, { key: 'u', content: 'Used in' }, { key: 't', content: 'Jira task' }] }}
        rows={data.upcoming.map((m) => ({
          key: m.id,
          cells: [
            { key: 'm', content: `${m.name} (${m.supplier || 'no supplier'})` },
            { key: 'e', content: `${m.certExpiry} · ${daysText(m.daysLeft)}` },
            { key: 's', content: <StatusLozenge status={m.status} /> },
            { key: 'u', content: m.usedIn.join(', ') || '-' },
            { key: 't', content: m.task?.key ? <Link href={`/browse/${m.task.key}`}>{m.task.key}</Link> : '-' },
          ],
        }))}
      />

      {data.activity?.length ? (
        <Stack space="space.050">
          <Heading size="small">Recent activity</Heading>
          {data.activity.map((a) => (
            <Text key={a.at}>
              {a.at.slice(0, 16).replace('T', ' ')}: {a.text}
            </Text>
          ))}
        </Stack>
      ) : null}
    </Stack>
  );
};

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------
const RISK_OPTIONS = [
  { label: 'Automatic (built-in rules)', value: '' },
  { label: 'Critical: needs a certificate', value: 'critical' },
  { label: 'Low risk: no certificate needed', value: 'low' },
  { label: 'Prohibited (haram)', value: 'prohibited' },
];

const MaterialModal = ({ material, issuers, onClose, onSaved }) => {
  const [m, setM] = useState({ name: '', supplier: '', category: '', certNumber: '', certIssuer: '', certExpiry: '', riskOverride: '', docLink: '', ...material });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setM({ ...m, [k]: e?.target ? e.target.value : e });
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await call('saveMaterial', { material: m });
      await onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  const issuerOptions = issuers.map((i) => ({ label: i, value: i }));
  return (
    <Modal onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{material?.id ? `Edit ${material.name}` : 'Add material'}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <Stack space="space.150">
          <Err error={error} />
          <Stack space="space.050">
            <Label labelFor="name">Material name</Label>
            <Textfield id="name" value={m.name} onChange={set('name')} placeholder="e.g. Gelatin (bovine)" />
          </Stack>
          <Inline space="space.150" grow="fill">
            <Stack space="space.050" grow="fill">
              <Label labelFor="supplier">Supplier</Label>
              <Textfield id="supplier" value={m.supplier} onChange={set('supplier')} />
            </Stack>
            <Stack space="space.050" grow="fill">
              <Label labelFor="category">Category</Label>
              <Textfield id="category" value={m.category} onChange={set('category')} placeholder="Flavour, Dairy, Fat..." />
            </Stack>
          </Inline>
          <Inline space="space.150" grow="fill">
            <Stack space="space.050" grow="fill">
              <Label labelFor="cert">Halal certificate number</Label>
              <Textfield id="cert" value={m.certNumber} onChange={set('certNumber')} placeholder="ID00110000123450124" />
            </Stack>
            <Stack space="space.050" grow="fill">
              <Label labelFor="expiry">Valid until</Label>
              <DatePicker id="expiry" value={m.certExpiry || undefined} onChange={(v) => setM({ ...m, certExpiry: v || '' })} dateFormat="YYYY-MM-DD" />
            </Stack>
          </Inline>
          <Stack space="space.050">
            <Label labelFor="issuer">Issued by</Label>
            <Select id="issuer" options={issuerOptions} value={m.certIssuer ? { label: m.certIssuer, value: m.certIssuer } : null} onChange={(o) => setM({ ...m, certIssuer: o?.value || '' })} isClearable />
          </Stack>
          <Stack space="space.050">
            <Label labelFor="risk">Risk class</Label>
            <Select id="risk" options={RISK_OPTIONS} value={RISK_OPTIONS.find((o) => o.value === (m.riskOverride || ''))} onChange={(o) => setM({ ...m, riskOverride: o?.value || '' })} />
          </Stack>
          <Stack space="space.050">
            <Label labelFor="doc">Link to certificate file (optional)</Label>
            <Textfield id="doc" value={m.docLink} onChange={set('docLink')} placeholder="https://..." />
          </Stack>
        </Stack>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>Cancel</Button>
        <LoadingButton appearance="primary" isLoading={busy} onClick={save}>Save</LoadingButton>
      </ModalFooter>
    </Modal>
  );
};

const Materials = ({ data, issuers, reload }) => {
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);
  const remove = async (id) => {
    try {
      await call('deleteMaterial', { id });
      await reload();
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <Stack space="space.200">
      <Inline space="space.100" alignBlock="center" spread="space-between">
        <Text>Every raw material, flavour, additive and packaging that touches your products.</Text>
        <Button appearance="primary" onClick={() => setEditing({})}>Add material</Button>
      </Inline>
      <Err error={error} />
      <DynamicTable
        rowsPerPage={20}
        emptyView="No materials yet."
        head={{
          cells: [
            { key: 'n', content: 'Material', isSortable: true },
            { key: 'r', content: 'Risk' },
            { key: 'c', content: 'Certificate' },
            { key: 'e', content: 'Valid until', isSortable: true },
            { key: 's', content: 'Status' },
            { key: 'u', content: 'Used in' },
            { key: 'a', content: '' },
          ],
        }}
        rows={data.materials.map((m) => ({
          key: m.id,
          cells: [
            { key: 'n', content: <Stack space="space.0"><Strong>{m.name}</Strong><Text size="small">{m.supplier}</Text></Stack> },
            { key: 'r', content: <RiskLozenge level={m.risk.level} /> },
            { key: 'c', content: m.certNumber ? <Stack space="space.0"><Text>{m.certNumber}</Text><Text size="small">{m.certIssuer}</Text></Stack> : '-' },
            { key: 'e', content: m.certExpiry ? `${m.certExpiry} (${daysText(m.daysLeft)})` : '-' },
            { key: 's', content: <Stack space="space.050"><StatusLozenge status={m.status} />{m.task?.key ? <Link href={`/browse/${m.task.key}`}>{m.task.key}</Link> : null}</Stack> },
            { key: 'u', content: m.usedIn.join(', ') || '-' },
            {
              key: 'a',
              content: (
                <ButtonGroup>
                  <Button spacing="compact" onClick={() => setEditing(m)}>Edit</Button>
                  <Button spacing="compact" appearance="subtle" onClick={() => remove(m.id)}>Delete</Button>
                </ButtonGroup>
              ),
            },
          ],
        }))}
      />
      <ModalTransition>
        {editing ? <MaterialModal material={editing} issuers={issuers} onClose={() => setEditing(null)} onSaved={reload} /> : null}
      </ModalTransition>
    </Stack>
  );
};

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------
const ProductModal = ({ product, materials, onClose, onSaved }) => {
  const [name, setName] = useState(product.name || '');
  const [ids, setIds] = useState(product.materialIds || []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const options = materials.map((m) => ({ label: `${m.name}${m.supplier ? ` (${m.supplier})` : ''}`, value: m.id }));
  const save = async () => {
    setBusy(true);
    try {
      await call('saveProduct', { product: { id: product.id, name, materialIds: ids } });
      await onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Modal onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{product.id ? `Edit ${product.name}` : 'Add product'}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <Stack space="space.150">
          <Err error={error} />
          <Stack space="space.050">
            <Label labelFor="pname">Product name</Label>
            <Textfield id="pname" value={name} onChange={(e) => setName(e.target.value)} />
          </Stack>
          <Stack space="space.050">
            <Label labelFor="pmats">Materials used (bill of materials)</Label>
            <Select id="pmats" isMulti options={options} value={options.filter((o) => ids.includes(o.value))} onChange={(sel) => setIds((sel || []).map((o) => o.value))} />
          </Stack>
        </Stack>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>Cancel</Button>
        <LoadingButton appearance="primary" isLoading={busy} onClick={save}>Save</LoadingButton>
      </ModalFooter>
    </Modal>
  );
};

const Products = ({ data, rawProducts, reload }) => {
  const [editing, setEditing] = useState(null);
  return (
    <Stack space="space.200">
      <Inline spread="space-between" alignBlock="center">
        <Text>A product is only as halal as its weakest material.</Text>
        <Button appearance="primary" onClick={() => setEditing({})}>Add product</Button>
      </Inline>
      <DynamicTable
        emptyView="No products yet."
        head={{ cells: [{ key: 'n', content: 'Product' }, { key: 's', content: 'Status' }, { key: 'm', content: 'Materials' }, { key: 'b', content: 'Problems' }, { key: 'a', content: '' }] }}
        rows={data.products.map((p) => ({
          key: p.id,
          cells: [
            { key: 'n', content: <Strong>{p.name}</Strong> },
            { key: 's', content: <LevelLozenge level={p.level} /> },
            { key: 'm', content: String(p.parts.length) },
            { key: 'b', content: [...p.blockers, ...p.warnings].map((b) => `${b.name} (${b.label})`).join(', ') || '-' },
            {
              key: 'a',
              content: (
                <ButtonGroup>
                  <Button spacing="compact" onClick={() => setEditing(rawProducts.find((r) => r.id === p.id) || p)}>Edit</Button>
                  <Button spacing="compact" appearance="subtle" onClick={async () => { await call('deleteProduct', { id: p.id }); await reload(); }}>Delete</Button>
                </ButtonGroup>
              ),
            },
          ],
        }))}
      />
      <ModalTransition>
        {editing ? <ProductModal product={editing} materials={data.materials} onClose={() => setEditing(null)} onSaved={reload} /> : null}
      </ModalTransition>
    </Stack>
  );
};

// ---------------------------------------------------------------------------
// Ingredient check
// ---------------------------------------------------------------------------
const VERDICT = {
  'not-halal': { appearance: 'error', title: 'Contains a prohibited ingredient' },
  'needs-certificates': { appearance: 'warning', title: 'Critical ingredients need halal certificates' },
  review: { appearance: 'information', title: 'Some ingredients are not in the rule base. Check them manually.' },
  'low-risk': { appearance: 'success', title: 'Low risk ingredients only' },
};

const IngredientCheck = () => {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await call('checkIngredients', { text }));
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };
  return (
    <Stack space="space.200">
      <Text>Paste an ingredient list from a supplier spec sheet or a product label (English or Bahasa Indonesia). Halal Trail flags what needs a certificate and what to ask the supplier.</Text>
      <TextArea value={text} onChange={(e) => setText(e.target.value)} placeholder="Tepung terigu, gula, margarin (minyak nabati, E471), susu bubuk, perisa rum, garam" />
      <Inline space="space.100">
        <LoadingButton appearance="primary" isLoading={busy} onClick={run} isDisabled={!text.trim()}>Check ingredients</LoadingButton>
        <Button appearance="subtle" onClick={() => setText('Wheat flour, sugar, margarine (palm oil, E471), gelatin, rum essence, skim milk powder, salt, water')}>Use an example</Button>
      </Inline>
      <Err error={error} />
      {result ? (
        <Stack space="space.150">
          <SectionMessage appearance={VERDICT[result.verdict].appearance} title={VERDICT[result.verdict].title}>
            <Text>
              {result.summary.prohibited} prohibited · {result.summary.critical} critical · {result.summary.unknown} unknown · {result.summary.low} low risk
            </Text>
          </SectionMessage>
          <DynamicTable
            head={{ cells: [{ key: 'i', content: 'Ingredient' }, { key: 'r', content: 'Risk' }, { key: 'w', content: 'Why' }, { key: 'a', content: 'Ask the supplier' }] }}
            rows={result.items.map((i, idx) => ({
              key: `${idx}`,
              cells: [
                { key: 'i', content: i.name },
                { key: 'r', content: <RiskLozenge level={i.level} /> },
                { key: 'w', content: i.matches.map((m) => m.why).join(' ') || 'Not in the rule base.' },
                { key: 'a', content: [...new Set(i.matches.map((m) => m.ask).filter(Boolean))].join(' ') || (i.level === 'unknown' ? 'Ask for a halal certificate or a source declaration.' : '-') },
              ],
            }))}
          />
          <Text size="small">Screening aid only. Your Halal Supervisor and the certification body make the final decision.</Text>
        </Stack>
      ) : null}
    </Stack>
  );
};

// ---------------------------------------------------------------------------
// Audit readiness
// ---------------------------------------------------------------------------
const Audit = () => {
  const [audit, setAudit] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    call('audit').then(setAudit).catch((e) => setError(e.message));
  }, []);
  if (error) return <Err error={error} />;
  if (!audit) return <Spinner />;
  return (
    <Stack space="space.200">
      <Heading size="medium">Audit readiness: {audit.score}%</Heading>
      <ProgressBar value={audit.score / 100} appearance={audit.score === 100 ? 'success' : 'default'} />
      <Text>Based on the Halal Product Assurance System (SJPH) checks an auditor looks at first.</Text>
      <Stack space="space.100">
        {audit.checks.map((c) => (
          <Inline key={c.id} space="space.100" alignBlock="center">
            <Lozenge appearance={c.ok ? 'success' : 'removed'}>{c.ok ? 'Pass' : 'Fix'}</Lozenge>
            <Strong>{c.title}</Strong>
            <Text>{c.detail}</Text>
          </Inline>
        ))}
      </Stack>
      {audit.atRisk.length ? (
        <SectionMessage appearance="warning" title="Products that would fail an audit today">
          <Stack space="space.050">
            {audit.atRisk.map((p) => (
              <Text key={p.name}>
                <Strong>{p.name}</Strong>: {p.blockers.join('; ')}
              </Text>
            ))}
          </Stack>
        </SectionMessage>
      ) : null}
    </Stack>
  );
};

// ---------------------------------------------------------------------------
// Settings (Jira project, supervisor, Teamwork Graph team, sample data)
// ---------------------------------------------------------------------------
const Settings = ({ reload }) => {
  const [s, setS] = useState(null);
  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);

  const load = async () => {
    const r = await call('settings');
    setS(r.settings);
    setProjects(r.projects);
  };
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  const run = async (name, fn) => {
    setBusy(name);
    setError(null);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    }
    setBusy('');
  };

  if (!s) return error ? <Err error={error} /> : <Spinner />;
  const projectOptions = projects.map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }));

  return (
    <Stack space="space.300">
      <Err error={error} />
      {msg ? <SectionMessage appearance="success"><Text>{msg}</Text></SectionMessage> : null}

      <Stack space="space.100">
        <Heading size="small">Jira tasks</Heading>
        <Label labelFor="proj">Project for halal renewal tasks</Label>
        <Select id="proj" options={projectOptions} value={projectOptions.find((o) => o.value === s.projectKey) || null} onChange={(o) => setS({ ...s, projectKey: o?.value || '' })} placeholder="Choose a project" />
        <Inline space="space.200" grow="fill">
          <Stack space="space.050" grow="fill">
            <Label labelFor="warn">Warn this many days before a certificate expires</Label>
            <Textfield id="warn" type="number" value={String(s.warnDays)} onChange={(e) => setS({ ...s, warnDays: e.target.value })} />
          </Stack>
          <Stack space="space.050" grow="fill">
            <Label labelFor="lead">Task due this many days before expiry</Label>
            <Textfield id="lead" type="number" value={String(s.leadDays)} onChange={(e) => setS({ ...s, leadDays: e.target.value })} />
          </Stack>
        </Inline>
        <Inline space="space.100" alignBlock="center">
          <Toggle id="auto" isChecked={!!s.autoTasks} onChange={() => setS({ ...s, autoTasks: !s.autoTasks })} />
          <Label labelFor="auto">Scan every day and create tasks automatically</Label>
        </Inline>
      </Stack>

      <Stack space="space.100">
        <Heading size="small">Halal Supervisor (Penyelia Halal)</Heading>
        <UserPicker label="Supervisor" name="supervisor" defaultValue={s.supervisorAccountId || undefined} onChange={(u) => setS({ ...s, supervisorAccountId: u?.id || '', supervisorName: u?.name || s.supervisorName })} />
        <Text size="small">Gets renewal tasks when no team is set below. Also shown in audit readiness.</Text>
      </Stack>

      <LoadingButton appearance="primary" isLoading={busy === 'save'} onClick={() => run('save', async () => { const next = await call('saveSettings', { settings: s }); setS(next); await reload(); setMsg('Settings saved.'); })}>
        Save settings
      </LoadingButton>

      <Stack space="space.100">
        <Heading size="small">Halal team from Teamwork Graph</Heading>
        <Text>Halal Trail reads the Teamwork Graph to find the team linked to your Jira project (and your own teams). Renewal tasks are then assigned to the team member with the fewest open halal tasks.</Text>
        {s.teamName ? (
          <SectionMessage appearance="information" title={`Using team: ${s.teamName}`}>
            <Text>{s.teamMembers.map((u) => u.name).join(', ') || 'No members found'}</Text>
          </SectionMessage>
        ) : null}
        <ButtonGroup>
          <LoadingButton isLoading={busy === 'teams'} onClick={() => run('teams', async () => setTeams(await call('suggestTeams')))}>Find teams</LoadingButton>
          {s.teamName ? <Button appearance="subtle" onClick={() => run('clear', async () => setS(await call('clearTeam')))}>Stop using team</Button> : null}
        </ButtonGroup>
        {teams ? (
          teams.teams.length ? (
            <Stack space="space.050">
              {teams.teams.map((t) => (
                <Inline key={t.id} space="space.100" alignBlock="center">
                  <Strong>{t.name}</Strong>
                  <Text size="small">{t.source}</Text>
                  <LoadingButton spacing="compact" isLoading={busy === t.id} onClick={() => run(t.id, async () => { setS(await call('useTeam', { teamAri: t.id, teamName: t.name })); setMsg(`Team ${t.name} saved.`); })}>
                    Use this team
                  </LoadingButton>
                </Inline>
              ))}
            </Stack>
          ) : (
            <SectionMessage appearance="warning" title="No teams found">
              <Text>Create a team (for example "Halal Team") in Atlassian Home, add members, and link it to your Jira project. {teams.errors.join(' ')}</Text>
            </SectionMessage>
          )
        ) : null}
      </Stack>

      <Stack space="space.100">
        <Heading size="small">Sample data</Heading>
        <Text>Replace all materials and products with a sample bakery (14 materials, 5 products) to try the app.</Text>
        <LoadingButton isLoading={busy === 'sample'} onClick={() => run('sample', async () => { await call('loadSample'); await reload(); setMsg('Sample bakery loaded. Open the Overview tab.'); })}>
          Load sample bakery
        </LoadingButton>
      </Stack>
    </Stack>
  );
};

// ---------------------------------------------------------------------------
const App = () => {
  const [data, setData] = useState(null);
  const [issuers, setIssuers] = useState([]);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState(0);

  const reload = async () => {
    try {
      setData(await call('dashboard'));
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    reload();
    call('issuers').then(setIssuers).catch(() => {});
  }, []);

  if (error && !data) return <Err error={error} />;
  if (!data) return <Spinner label="Loading Halal Trail" />;

  return (
    <Stack space="space.200">
      <Inline spread="space-between" alignBlock="center">
        <Heading size="large">Halal Trail</Heading>
        <Text>Today: {data.today}</Text>
      </Inline>
      <Tabs id="tabs" selected={tab} onChange={setTab}>
        <TabList>
          <Tab>Overview</Tab>
          <Tab>Materials</Tab>
          <Tab>Products</Tab>
          <Tab>Ingredient check</Tab>
          <Tab>Audit readiness</Tab>
          <Tab>Settings</Tab>
        </TabList>
        <TabPanel>
          <Box padding="space.200"><Overview data={data} reload={reload} goTo={setTab} /></Box>
        </TabPanel>
        <TabPanel>
          <Box padding="space.200"><Materials data={data} issuers={issuers} reload={reload} /></Box>
        </TabPanel>
        <TabPanel>
          <Box padding="space.200"><Products data={data} rawProducts={data.products.map((p) => ({ id: p.id, name: p.name, materialIds: p.parts.map((x) => x.id) }))} reload={reload} /></Box>
        </TabPanel>
        <TabPanel>
          <Box padding="space.200"><IngredientCheck /></Box>
        </TabPanel>
        <TabPanel>
          <Box padding="space.200">{tab === 4 ? <Audit key={JSON.stringify(data.totals)} /> : null}</Box>
        </TabPanel>
        <TabPanel>
          <Box padding="space.200"><Settings reload={reload} /></Box>
        </TabPanel>
      </Tabs>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
