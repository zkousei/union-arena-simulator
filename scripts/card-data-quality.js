import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { validateOfficialCardDataset, findOfficialCardConflicts } from '../src/data/officialCardValidation.js';

// Explicitly selected normal printings for the five reviewed text differences.
// Only effect text is shared; other stat differences still require review.
const NORMAL_TEXT_SOURCES = new Map([
  ['DGM-1-009', 'UA58BT/DGM-1-009'],
  ['DGM-1-010', 'UA58BT/DGM-1-010'],
  ['MGS-2-015', 'EX18BT/MGS-2-015'],
  ['MGS-2-043', 'EX18BT/MGS-2-043'],
  ['REZ-2-011', 'EX17BT/REZ-2-011'],
]);

function preferReviewedNormalText(cards) {
  const byCode = new Map(cards.map(card => [card.code, card]));
  return cards.map(card => {
    const number = card.code.split('/')[1]?.replace(/_p\d+$/i, '');
    const sourceCode = NORMAL_TEXT_SOURCES.get(number);
    if (!sourceCode) return card;
    const source = byCode.get(sourceCode);
    if (!source || source.isUnrevealed || typeof source.effectText !== 'string' || !source.effectText.trim()) {
      throw new Error(`Missing published normal printing text: ${sourceCode}`);
    }
    return card.effectText === source.effectText ? card : { ...card, effectText: source.effectText };
  });
}

export function publishCardData(outputPath, cards, previous, { dryRun = false } = {}) {
  cards = preferReviewedNormalText(cards);
  validateOfficialCardDataset(cards, previous);
  const oldByCode = new Map(previous.map(card => [card.code, card]));
  const changes = [];
  let added = 0;
  for (const card of cards) {
    const old = oldByCode.get(card.code);
    if (!old) { added++; changes.push({ code: card.code, fields: ['new'] }); continue; }
    const fields = [...new Set([...Object.keys(old), ...Object.keys(card)])].filter(field => JSON.stringify(old[field]) !== JSON.stringify(card[field]));
    if (fields.length) changes.push({ code: card.code, fields });
  }
  const report = { total: cards.length, added, updated: changes.length - added, changes, pendingPrintingReviews: findOfficialCardConflicts(cards) };
  // A long-running fetch must not overwrite edits made since it started.
  if (fs.existsSync(outputPath) && JSON.stringify(JSON.parse(fs.readFileSync(outputPath, 'utf8'))) !== JSON.stringify(previous)) {
    throw new Error('Card source changed during update; no data saved.');
  }
  if (!dryRun) {
    const temporaryPath = `${outputPath}.${randomUUID()}.tmp`;
    try {
      fs.writeFileSync(temporaryPath, JSON.stringify(cards, null, 2), { encoding: 'utf8', flag: 'wx' });
      fs.renameSync(temporaryPath, outputPath);
    } finally { if (fs.existsSync(temporaryPath)) fs.unlinkSync(temporaryPath); }
  }
  return report;
}
