// Sample data for a small bakery, so judges and new users can try the app in one click.
// Dates are relative to today so the sample always shows a realistic mix of states.
import { isoDay } from './compliance.js';

const plus = (today, days) => isoDay(new Date(new Date(today).getTime() + days * 86400000));

export function sampleData(today = new Date()) {
  const m = (id, name, supplier, category, certNumber, issuer, days) => ({
    id,
    name,
    supplier,
    category,
    certNumber: certNumber || '',
    certIssuer: certNumber ? issuer : '',
    certExpiry: certNumber ? plus(today, days) : '',
    sample: true,
  });
  const materials = [
    m('m-flour', 'Wheat flour (fortified)', 'PT Sumber Gandum', 'Flour', 'ID00110000123450124', 'BPJPH (Indonesia)', 410),
    m('m-sugar', 'Refined sugar', 'PT Manis Jaya', 'Sugar', 'ID00210000234560223', 'BPJPH (Indonesia)', 25),
    m('m-margarine', 'Margarine', 'PT Mentega Nusantara', 'Fat', 'ID00310000345670322', 'BPJPH (Indonesia)', 190),
    m('m-yeast', 'Instant yeast', 'Lesaffre (import)', 'Baking aid', 'HFCE-2025-0098', 'HFCE (Europe)', -12),
    m('m-improver', 'Bread improver', 'CV Roti Prima', 'Baking aid', '', '', 0),
    m('m-milk', 'Skim milk powder', 'NZ Dairy Co. (import)', 'Dairy', 'HFA-2024-5531', 'HFA (UK)', 52),
    m('m-cheese', 'Cheddar cheese', 'PT Keju Indah', 'Dairy', 'ID00410000456780421', 'BPJPH (Indonesia)', 300),
    m('m-choc', 'Chocolate compound', 'PT Kakao Mas', 'Chocolate', 'ID00510000567890520', 'BPJPH (Indonesia)', 140),
    m('m-gelatin', 'Gelatin (bovine)', 'Gelita Asia', 'Gelling agent', 'JAKIM-1234-56/2025', 'JAKIM (Malaysia)', 75),
    m('m-rum', 'Rum essence', 'Toko Bahan Kue Sejahtera', 'Flavour', '', '', 0),
    m('m-egg', 'Fresh eggs', 'Peternakan Ayam Makmur', 'Egg', '', '', 0),
    m('m-salt', 'Iodized salt', 'PT Garam Segar', 'Salt', '', '', 0),
    m('m-water', 'Water', 'Local supply', 'Water', '', '', 0),
    m('m-vanilla', 'Vanilla flavour', 'PT Aroma Rasa', 'Flavour', 'ID00610000678900619', 'BPJPH (Indonesia)', 600),
  ];
  const products = [
    { id: 'p-white', name: 'Roti Tawar (white bread)', materialIds: ['m-flour', 'm-sugar', 'm-margarine', 'm-yeast', 'm-improver', 'm-salt', 'm-water'], sample: true },
    { id: 'p-cheese', name: 'Roti Keju (cheese bun)', materialIds: ['m-flour', 'm-sugar', 'm-margarine', 'm-yeast', 'm-milk', 'm-cheese', 'm-egg', 'm-salt', 'm-water'], sample: true },
    { id: 'p-choc', name: 'Roti Cokelat (chocolate bun)', materialIds: ['m-flour', 'm-sugar', 'm-margarine', 'm-yeast', 'm-choc', 'm-egg', 'm-vanilla', 'm-water'], sample: true },
    { id: 'p-bolu', name: 'Bolu Rum (rum sponge cake)', materialIds: ['m-flour', 'm-sugar', 'm-egg', 'm-margarine', 'm-rum'], sample: true },
    { id: 'p-pudding', name: 'Puding Susu (milk pudding)', materialIds: ['m-milk', 'm-sugar', 'm-gelatin', 'm-vanilla', 'm-water'], sample: true },
  ];
  return { materials, products };
}
