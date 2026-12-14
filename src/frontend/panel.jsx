import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Button, DatePicker, Inline, Label, LoadingButton, SectionMessage, Select, Spinner, Stack, Strong, Text, TextArea, Textfield } from '@forge/react';
import { call, StatusLozenge, RiskLozenge, daysText } from './common.jsx';

const RenewForm = ({ material, issuers, onDone }) => {
  const [certNumber, setNumber] = useState('');
  const [certIssuer, setIssuer] = useState(material.certIssuer || '');
  const [certExpiry, setExpiry] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onDone(await call('recordCertificate', { materialId: material.id, certNumber, certIssuer, certExpiry }));
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };
  const options = issuers.map((i) => ({ label: i, value: i }));
  return (
    <Stack space="space.100">
      <Strong>Record the new certificate</Strong>
      {error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null}
      <Label labelFor="num">Certificate number</Label>
      <Textfield id="num" value={certNumber} onChange={(e) => setNumber(e.target.value)} />
      <Label labelFor="iss">Issued by</Label>
      <Select id="iss" options={options} value={certIssuer ? { label: certIssuer, value: certIssuer } : null} onChange={(o) => setIssuer(o?.value || '')} />
      <Label labelFor="exp">Valid until</Label>
      <DatePicker id="exp" value={certExpiry || undefined} onChange={(v) => setExpiry(v || '')} dateFormat="YYYY-MM-DD" />
      <LoadingButton appearance="primary" isLoading={busy} isDisabled={!certNumber || !certExpiry} onClick={save}>
        Save and close task
      </LoadingButton>
    </Stack>
  );
};

const QuickCheck = () => {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  return (
    <Stack space="space.100">
      <Text>Changing a recipe or a supplier? Paste the new ingredients to see the halal risk before you approve.</Text>
      <TextArea value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. emulsifier E471, gelatin, cocoa powder" />
      <Button onClick={async () => setResult(await call('checkIngredients', { text }))} isDisabled={!text.trim()}>
        Check
      </Button>
      {result
        ? result.items.map((i, idx) => (
            <Inline key={`${idx}`} space="space.100" alignBlock="center" shouldWrap>
              <RiskLozenge level={i.level} />
              <Text>{i.name}</Text>
            </Inline>
          ))
        : null}
    </Stack>
  );
};

const Panel = () => {
  const [ctx, setCtx] = useState(null);
  const [issuers, setIssuers] = useState([]);
  const [done, setDone] = useState(null);
  const [error, setError] = useState(null);

  const load = () => call('issueContext').then(setCtx).catch((e) => setError(e.message));
  useEffect(() => {
    load();
    call('issuers').then(setIssuers).catch(() => {});
  }, []);

  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!ctx) return <Spinner />;
  if (!ctx.linked) return <QuickCheck />;

  const m = ctx.material;
  return (
    <Stack space="space.150">
      <Inline space="space.100" alignBlock="center">
        <Strong>{m.name}</Strong>
        <StatusLozenge status={ctx.status.status} />
      </Inline>
      <Text>Supplier: {m.supplier || '-'}</Text>
      {m.certNumber ? (
        <Text>
          Certificate {m.certNumber} ({m.certIssuer || 'issuer not set'}), valid until {m.certExpiry} ({daysText(ctx.status.daysLeft)})
        </Text>
      ) : (
        <Text>No halal certificate recorded.</Text>
      )}
      <Text>Used in: {ctx.usedIn.join(', ') || 'no products'}</Text>
      {done ? (
        <SectionMessage appearance="success" title={`Saved. ${m.name} is now "${done.status}".`}>
          <Text>{done.task?.closed ? 'This task has been moved to Done.' : 'The task stays open because the material still needs attention.'}</Text>
        </SectionMessage>
      ) : ctx.status.status === 'prohibited' ? (
        <SectionMessage appearance="error" title="Prohibited material">
          <Text>Replace it with a certified alternative, then remove it from the product in Halal Trail.</Text>
        </SectionMessage>
      ) : (
        <RenewForm material={m} issuers={issuers} onDone={(r) => { setDone(r); load(); }} />
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <Panel />
  </React.StrictMode>,
);
