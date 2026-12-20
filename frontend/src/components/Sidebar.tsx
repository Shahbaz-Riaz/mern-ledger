import { useState } from 'react';
import type { Account, DrCr } from '../types';

interface Props {
  accounts: Account[];
  selectedId: string | null;
  loading?: boolean;
  onSelect: (id: string) => void;
  onCreate: (data: { name: string; openingBalance: number; openingType: DrCr }) => Promise<void>;
  onUpdate: (id: string, data: Partial<Pick<Account, 'name' | 'openingBalance' | 'openingType'>>) => Promise<void>;
  onDelete: (id: string) => void;
}

export default function Sidebar({ accounts, selectedId, loading, onSelect, onCreate, onUpdate, onDelete }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');
  const [openingType, setOpeningType] = useState<DrCr>('Dr');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editBalance, setEditBalance] = useState('');
  const [editType, setEditType] = useState<DrCr>('Dr');

  const handleSubmit = async () => {
    if (!name.trim()) {
      setFormError('Account name is required.');
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await onCreate({ name: name.trim(), openingBalance: Number(openingBalance) || 0, openingType });
      setName('');
      setOpeningBalance('');
      setOpeningType('Dr');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (acc: Account) => {
    setEditingId(acc._id);
    setEditName(acc.name);
    setEditBalance(String(acc.openingBalance || 0));
    setEditType(acc.openingType);
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editName.trim()) return;
    setSaving(true);
    try {
      await onUpdate(editingId, {
        name: editName.trim(),
        openingBalance: Number(editBalance) || 0,
        openingType: editType,
      });
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside className="sidebar">
      <h1 className="sidebar-title">Ledger</h1>
      <ul className="account-list">
        {loading && accounts.length === 0 && (
          <li style={{ padding: '8px 12px', opacity: 0.7, fontSize: '0.9rem' }}>Loading accounts…</li>
        )}
        {accounts.map((acc) =>
          editingId === acc._id ? (
            <li key={acc._id} className="new-account-form" style={{ margin: '6px 0' }}>
              <input
                autoFocus
                placeholder="Account name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit()}
              />
              <div className="form-row">
                <input
                  type="number"
                  placeholder="Opening balance"
                  value={editBalance}
                  onChange={(e) => setEditBalance(e.target.value)}
                />
                <select value={editType} onChange={(e) => setEditType(e.target.value as DrCr)}>
                  <option value="Dr">Dr</option>
                  <option value="Cr">Cr</option>
                </select>
              </div>
              <div className="form-actions">
                <button className="btn-primary" onClick={handleSaveEdit} disabled={saving}>
                  Save
                </button>
                <button className="btn-secondary" onClick={() => setEditingId(null)}>
                  Cancel
                </button>
              </div>
            </li>
          ) : (
            <li
              key={acc._id}
              className={`account-item ${acc._id === selectedId ? 'active' : ''}`}
              onClick={() => onSelect(acc._id)}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="account-dot" />
                {acc.name}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  className="account-delete"
                  title="Edit account"
                  onClick={(e) => {
                    e.stopPropagation();
                    startEdit(acc);
                  }}
                >
                  ✎
                </button>
                <button
                  className="account-delete"
                  title="Delete account"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`Delete the account "${acc.name}" and all its entries?`)) onDelete(acc._id);
                  }}
                >
                  ✕
                </button>
              </span>
            </li>
          )
        )}
      </ul>

      {!showForm && (
        <button className="new-account-btn" onClick={() => setShowForm(true)}>
          + New account
        </button>
      )}

      {showForm && (
        <div className="new-account-form">
          {formError && <div style={{ color: '#b91c1c', fontSize: '0.8rem', marginBottom: 6 }}>{formError}</div>}
          <input
            autoFocus
            placeholder="Account name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          />
          <div className="form-row">
            <input
              type="number"
              placeholder="Opening balance"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
            />
            <select value={openingType} onChange={(e) => setOpeningType(e.target.value as DrCr)}>
              <option value="Dr">Dr</option>
              <option value="Cr">Cr</option>
            </select>
          </div>
          <div className="form-actions">
            <button className="btn-primary" onClick={handleSubmit} disabled={saving}>
              {saving ? 'Saving…' : 'Create'}
            </button>
            <button className="btn-secondary" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
