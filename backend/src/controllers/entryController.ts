import { Request, Response } from 'express';
import Entry from '../models/Entry';
import Account from '../models/Account';
import { recalculateAccountBalances } from '../utils/recalculateBalances';

export async function listEntries(req: Request, res: Response) {
  const { accountId } = req.params;
  const { search, from, to } = req.query;

  const filter: Record<string, unknown> = { account: accountId };
  if (typeof search === 'string' && search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ particulars: regex }, { folio: regex }];
  }
  if (typeof from === 'string' || typeof to === 'string') {
    const dateFilter: Record<string, Date> = {};
    if (typeof from === 'string' && from) dateFilter.$gte = new Date(from);
    if (typeof to === 'string' && to) {
      const toDate = new Date(to);
      toDate.setUTCHours(23, 59, 59, 999);
      dateFilter.$lte = toDate;
    }
    if (Object.keys(dateFilter).length > 0) filter.date = dateFilter;
  }

  const entries = await Entry.find(filter).sort({ date: 1, order: 1 });
  res.json(entries);
}

export async function createEntry(req: Request, res: Response) {
  const { accountId } = req.params;
  const { date, particulars, folio = '', debit = 0, credit = 0 } = req.body;

  const account = await Account.findById(accountId);
  if (!account) return res.status(404).json({ message: 'Account not found.' });
  if (!particulars || !particulars.trim()) {
    return res.status(400).json({ message: 'Particulars are required.' });
  }
  if (Number(debit) > 0 && Number(credit) > 0) {
    return res.status(400).json({ message: 'An entry cannot have both a debit and a credit amount.' });
  }
  if ((Number(debit) || 0) <= 0 && (Number(credit) || 0) <= 0) {
    return res.status(400).json({ message: 'Either a debit or a credit amount greater than 0 is required.' });
  }

  const lastEntry = await Entry.findOne({ account: accountId }).sort({ order: -1 });
  const order = lastEntry ? lastEntry.order + 1 : 1;

  const entry = await Entry.create({
    account: accountId,
    date: date,
    particulars: particulars.trim(),
    folio,
    debit: Number(debit) || 0,
    credit: Number(credit) || 0,
    order,
  });

  await recalculateAccountBalances(accountId);
  const fresh = await Entry.findById(entry._id);
  res.status(201).json(fresh);
}

export async function updateEntry(req: Request, res: Response) {
  const { accountId, entryId } = req.params;
  const { date, particulars, folio, debit, credit } = req.body;

  const existing = await Entry.findOne({ _id: entryId, account: accountId });
  if (!existing) return res.status(404).json({ message: 'Entry not found.' });

  if (particulars !== undefined && !String(particulars).trim()) {
    return res.status(400).json({ message: 'Particulars are required.' });
  }

  const nextDebit = debit !== undefined ? Number(debit) || 0 : existing.debit;
  const nextCredit = credit !== undefined ? Number(credit) || 0 : existing.credit;

  if (nextDebit > 0 && nextCredit > 0) {
    return res.status(400).json({ message: 'An entry cannot have both a debit and a credit amount.' });
  }
  if (nextDebit <= 0 && nextCredit <= 0) {
    return res.status(400).json({ message: 'Either a debit or a credit amount greater than 0 is required.' });
  }

  const entry = await Entry.findOneAndUpdate(
    { _id: entryId, account: accountId },
    {
      ...(date !== undefined && { date }),
      ...(particulars !== undefined && { particulars: String(particulars).trim() }),
      ...(folio !== undefined && { folio }),
      ...(debit !== undefined && { debit: nextDebit }),
      ...(credit !== undefined && { credit: nextCredit }),
    },
    { new: true, runValidators: true }
  );
  if (!entry) return res.status(404).json({ message: 'Entry not found.' });

  await recalculateAccountBalances(accountId);
  const fresh = await Entry.findById(entry._id);
  res.json(fresh);
}

export async function deleteEntry(req: Request, res: Response) {
  const { accountId, entryId } = req.params;
  const entry = await Entry.findOneAndDelete({ _id: entryId, account: accountId });
  if (!entry) return res.status(404).json({ message: 'Entry not found.' });
  await recalculateAccountBalances(accountId);
  res.status(204).send();
}

export async function exportCsv(req: Request, res: Response) {
  const { accountId } = req.params;
  const account = await Account.findById(accountId);
  if (!account) return res.status(404).json({ message: 'Account not found.' });

  const entries = await Entry.find({ account: accountId }).sort({ date: 1, order: 1 });

  const header = ['Date', 'Particulars', 'Folio', 'Debit', 'Credit', 'Balance'];
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const rows = entries.map((e) => [
    new Date(e.date).toLocaleDateString('en-GB'),
    escape(e.particulars),
    escape(e.folio || '-'),
    e.debit ? e.debit.toFixed(2) : '',
    e.credit ? e.credit.toFixed(2) : '',
    `${e.balance.toFixed(2)} ${e.drOrCr}`,
  ]);

  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const filename = `${account.name.replace(/[^a-z0-9]+/gi, '_')}_ledger.csv`;

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
}
