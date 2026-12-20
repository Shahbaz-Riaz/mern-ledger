import type { Account, Entry, NewEntryInput } from '../types';
import EntryRow from './EntryRow';
import NewEntryRow from './NewEntryRow';
import { exportLedgerPdf } from '../utils/exportPdf';
import { api } from '../api/client';

interface Props {
  account: Account;
  entries: Entry[];
  loading?: boolean;
  pageNo: number;
  search: string;
  fromDate: string;
  toDate: string;
  onSearchChange: (val: string) => void;
  onFromDateChange: (val: string) => void;
  onToDateChange: (val: string) => void;
  onAdd: (data: NewEntryInput) => Promise<void>;
  onUpdate: (id: string, data: Partial<NewEntryInput>) => Promise<void>;
  onDelete: (id: string) => void;
}

export default function LedgerBook({
  account,
  entries,
  loading,
  pageNo,
  search,
  fromDate,
  toDate,
  onSearchChange,
  onFromDateChange,
  onToDateChange,
  onAdd,
  onUpdate,
  onDelete,
}: Props) {
  const last = entries[entries.length - 1];
  const totalDebit = entries.reduce((sum, e) => sum + (e.debit || 0), 0);
  const totalCredit = entries.reduce((sum, e) => sum + (e.credit || 0), 0);
  const hasFilters = Boolean(search || fromDate || toDate);

  return (
    <div className="ledger-book">
      <div className="ledger-topbar">
        <div>
          <div className="ledger-brand">Ledger</div>
        </div>
        <div className="ledger-toolbar">
          <button className="toolbar-btn" onClick={() => window.print()}>
            Print
          </button>
          <button className="toolbar-btn" onClick={() => exportLedgerPdf(account, entries)}>
            Export PDF
          </button>
          <a className="toolbar-btn" href={api.csvExportUrl(account._id)} style={{ textDecoration: 'none' }}>
            Export CSV
          </a>
        </div>
        <div className="ledger-page-no">{pageNo}</div>
      </div>

      <div className="account-heading">
        <span className="label">Account of</span>
        <span className="name">{account.name}</span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, alignItems: 'center' }}>
        <input
          type="search"
          placeholder="Search particulars or folio…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          style={{ padding: '4px 8px', flex: '1 1 180px' }}
        />
        <input
          type="date"
          aria-label="From date"
          value={fromDate}
          onChange={(e) => onFromDateChange(e.target.value)}
          style={{ padding: '4px 8px' }}
        />
        <input
          type="date"
          aria-label="To date"
          value={toDate}
          onChange={(e) => onToDateChange(e.target.value)}
          style={{ padding: '4px 8px' }}
        />
        {hasFilters && (
          <button
            type="button"
            className="toolbar-btn"
            onClick={() => {
              onSearchChange('');
              onFromDateChange('');
              onToDateChange('');
            }}
          >
            Clear
          </button>
        )}
      </div>

      <div className="ledger-table-wrap">
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Particulars</th>
              <th>Folio</th>
              <th className="num">Debit</th>
              <th className="num">Credit</th>
              <th className="num">Balance</th>
              <th style={{ width: 44 }}></th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="empty-state">
                  Loading entries…
                </td>
              </tr>
            )}
            {!loading && entries.length === 0 && (
              <tr>
                <td colSpan={7} className="empty-state">
                  {hasFilters ? 'No entries match the current filter.' : 'No entries yet — add the first transaction below.'}
                </td>
              </tr>
            )}
            {entries.map((entry) => (
              <EntryRow key={entry._id} entry={entry} onUpdate={onUpdate} onDelete={onDelete} />
            ))}
            <NewEntryRow onAdd={onAdd} />
          </tbody>
        </table>
      </div>

      <div className="ledger-footer" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
        <span style={{ fontSize: '0.9rem', opacity: 0.85 }}>
          Total Debit: <strong>{totalDebit.toFixed(2)}</strong> &nbsp;|&nbsp; Total Credit: <strong>{totalCredit.toFixed(2)}</strong>
        </span>
        <div>
          <span className="label">Total Balance Carried Forward</span>{' '}
          <span className="value">
            {last ? `${last.balance.toFixed(2)} ${last.drOrCr}` : `${account.openingBalance.toFixed(2)} ${account.openingType}`}
          </span>
        </div>
      </div>
    </div>
  );
}
