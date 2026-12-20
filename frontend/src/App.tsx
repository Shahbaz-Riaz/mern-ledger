import { useEffect, useState, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import LedgerBook from './components/LedgerBook';
import { api } from './api/client';
import type { Account, DrCr, Entry, NewEntryInput } from './types';
import './styles/ledger.css';

export default function App() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const data = await api.listAccounts();
      setAccounts(data);
      if (!selectedId && data.length > 0) setSelectedId(data[0]._id);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingAccounts(false);
    }
  }, [selectedId]);

  const loadEntries = useCallback(
    async (accountId: string, filters?: { search?: string; from?: string; to?: string }) => {
      setLoadingEntries(true);
      try {
        const data = await api.listEntries(accountId, filters);
        setEntries(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoadingEntries(false);
      }
    },
    []
  );

  useEffect(() => {
    loadAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedId) loadEntries(selectedId, { search, from: fromDate, to: toDate });
    else setEntries([]);
  }, [selectedId, search, fromDate, toDate, loadEntries]);

  const handleCreateAccount = async (data: { name: string; openingBalance: number; openingType: DrCr }) => {
    setError(null);
    try {
      const account = await api.createAccount(data);
      setAccounts((prev) => [...prev, account]);
      setSelectedId(account._id);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleUpdateAccount = async (
    id: string,
    data: Partial<Pick<Account, 'name' | 'openingBalance' | 'openingType'>>
  ) => {
    setError(null);
    try {
      const updated = await api.updateAccount(id, data);
      setAccounts((prev) => prev.map((a) => (a._id === id ? updated : a)));
      if (selectedId === id) {
        await loadEntries(id, { search, from: fromDate, to: toDate });
      }
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  };

  const handleDeleteAccount = async (id: string) => {
    setError(null);
    try {
      await api.deleteAccount(id);
      setAccounts((prev) => {
        const remaining = prev.filter((a) => a._id !== id);
        if (selectedId === id) {
          setSelectedId(remaining.length ? remaining[0]._id : null);
        }
        return remaining;
      });
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAddEntry = async (data: NewEntryInput) => {
    if (!selectedId) return;
    setError(null);
    try {
      await api.createEntry(selectedId, data);
      await loadEntries(selectedId, { search, from: fromDate, to: toDate });
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  };

  const handleUpdateEntry = async (entryId: string, data: Partial<NewEntryInput>) => {
    if (!selectedId) return;
    setError(null);
    try {
      await api.updateEntry(selectedId, entryId, data);
      await loadEntries(selectedId, { search, from: fromDate, to: toDate });
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (!selectedId) return;
    setError(null);
    try {
      await api.deleteEntry(selectedId, entryId);
      await loadEntries(selectedId, { search, from: fromDate, to: toDate });
    } catch (err: any) {
      setError(err.message);
    }
  };

  const selectedAccount = accounts.find((a) => a._id === selectedId) || null;
  const pageNo = selectedAccount ? accounts.findIndex((a) => a._id === selectedAccount._id) + 1 : 1;

  return (
    <div className="app-shell">
      <Sidebar
        accounts={accounts}
        selectedId={selectedId}
        loading={loadingAccounts}
        onSelect={setSelectedId}
        onCreate={handleCreateAccount}
        onUpdate={handleUpdateAccount}
        onDelete={handleDeleteAccount}
      />
      <main className="ledger-main">
        <div style={{ width: '100%', maxWidth: 980 }}>
          {error && (
            <div className="error-banner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss error"
                style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', fontWeight: 700 }}
              >
                ×
              </button>
            </div>
          )}
          {selectedAccount ? (
            <LedgerBook
              account={selectedAccount}
              entries={entries}
              loading={loadingEntries}
              pageNo={pageNo}
              search={search}
              fromDate={fromDate}
              toDate={toDate}
              onSearchChange={setSearch}
              onFromDateChange={setFromDate}
              onToDateChange={setToDate}
              onAdd={handleAddEntry}
              onUpdate={handleUpdateEntry}
              onDelete={handleDeleteEntry}
            />
          ) : (
            <div className="ledger-book">
              <p className="empty-state">
                {loadingAccounts ? 'Loading accounts…' : 'Create an account from the sidebar to start a new ledger page.'}
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
