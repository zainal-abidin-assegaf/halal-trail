import React from 'react';
import { Lozenge } from '@forge/react';
import { invoke } from '@forge/bridge';

export async function call(name, payload) {
  const res = await invoke(name, payload);
  if (!res?.ok) throw new Error(res?.error || 'Something went wrong.');
  return res.data;
}

const STATUS_APPEARANCE = {
  prohibited: 'removed',
  expired: 'removed',
  missing: 'removed',
  expiring: 'moved',
  valid: 'success',
  exempt: 'default',
};

const STATUS_TEXT = {
  prohibited: 'Not halal',
  expired: 'Expired',
  missing: 'No certificate',
  expiring: 'Expiring soon',
  valid: 'Certified',
  exempt: 'Not needed',
};

export const StatusLozenge = ({ status }) => (
  <Lozenge appearance={STATUS_APPEARANCE[status] || 'default'} isBold={status !== 'valid' && status !== 'exempt'}>
    {STATUS_TEXT[status] || status}
  </Lozenge>
);

const LEVEL_APPEARANCE = { 'at-risk': 'removed', watch: 'moved', ok: 'success' };
const LEVEL_TEXT = { 'at-risk': 'At risk', watch: 'Watch', ok: 'Halal OK' };
export const LevelLozenge = ({ level }) => (
  <Lozenge appearance={LEVEL_APPEARANCE[level] || 'default'} isBold={level !== 'ok'}>
    {LEVEL_TEXT[level] || level}
  </Lozenge>
);

const RISK_APPEARANCE = { prohibited: 'removed', critical: 'moved', low: 'success', unknown: 'default' };
const RISK_TEXT = { prohibited: 'Prohibited', critical: 'Critical: needs certificate', low: 'Low risk', unknown: 'Unknown: check manually' };
export const RiskLozenge = ({ level }) => <Lozenge appearance={RISK_APPEARANCE[level] || 'default'}>{RISK_TEXT[level] || level}</Lozenge>;

export function daysText(daysLeft) {
  if (daysLeft === null || daysLeft === undefined) return '';
  if (daysLeft < 0) return `${-daysLeft} days ago`;
  if (daysLeft === 0) return 'today';
  return `in ${daysLeft} days`;
}
