import React, { useCallback, useEffect, useState } from 'react';
import {
  UserPlus,
  Shield,
  Settings,
  Database,
  Download,
  Activity
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import {
  LoadingSpinner,
  Pagination,
  StatusBadge
} from '../components/ui/Common';

type AdminTab = 'users' | 'roles' | 'settings' | 'audit' | 'backups';

export const AdminPage: React.FC = () => {
  const { showToast } = useToast();
  const [tab, setTab] = useState<AdminTab>('users');
  const [loading, setLoading] = useState(true);

  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [settings, setSettings] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPages, setAuditPages] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);
  const [backups, setBackups] = useState<any[]>([]);

  const [newUser, setNewUser] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    roleName: 'REGISTRAR',
    password: ''
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, rRes, sRes, aRes, bRes] = await Promise.all([
        api.get<{ items: any[] }>('/admin/users?limit=100'),
        api.get<{ roles: any[]; permissions: any[] }>('/admin/roles'),
        api.get<{ settings: any[] }>('/admin/settings'),
        api.get<{ items: any[]; pages: number; total: number }>(
          `/admin/audit-logs?page=${auditPage}&limit=20`
        ),
        api.get<any[]>('/admin/backups')
      ]);
      setUsers(uRes.items);
      setRoles(rRes.roles);
      setPermissions(rRes.permissions);
      setSettings(sRes.settings);
      setAuditLogs(aRes.items);
      setAuditPages(aRes.pages);
      setAuditTotal(aRes.total);
      setBackups(bRes);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load', 'error');
    } finally {
      setLoading(false);
    }
  }, [auditPage, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/users', newUser);
      showToast('User account created', 'success');
      setNewUser({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        roleName: 'REGISTRAR',
        password: ''
      });
      loadAll();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Create failed', 'error');
    }
  };

  const toggleUserActive = async (u: any) => {
    try {
      await api.patch(`/admin/users/${u._id}`, { isActive: !u.isActive });
      showToast('User status updated', 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Update failed', 'error');
    }
  };

  const toggleRolePerm = async (role: any, permCode: string) => {
    const exists = role.permissionCodes.includes(permCode);
    const updated = exists
      ? role.permissionCodes.filter((c: string) => c !== permCode)
      : [...role.permissionCodes, permCode];
    try {
      await api.put(`/admin/roles/${role._id}/permissions`, {
        permissionCodes: updated
      });
      showToast(`Updated permissions for ${role.name}`, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed', 'error');
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/admin/settings', {
        settings: settings.map((s) => ({ key: s.key, value: s.value }))
      });
      showToast('System configuration saved', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Save failed', 'error');
    }
  };

  const createBackup = async () => {
    try {
      const res = await api.post<{ filename: string }>('/admin/backups');
      showToast(`Backup created: ${res.filename}`, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Backup failed', 'error');
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
          System Administration & Security
        </h2>
        <p className="text-sm text-slate-500">
          Manage user accounts, role permissions, configurable registration rules,
          audit logs, and MongoDB backups.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['users', 'User Accounts'],
            ['roles', 'Roles & Permissions'],
            ['settings', 'System Settings'],
            ['audit', 'Audit Trail'],
            ['backups', 'Database Backups']
          ] as Array<[AdminTab, string]>
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === k
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={handleCreateUser} className="card space-y-3 p-5">
            <h3 className="flex items-center gap-2 font-bold">
              <UserPlus className="h-4 w-4 text-indigo-600" /> Create Staff / User
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">First Name</label>
                <input
                  required
                  className="input"
                  value={newUser.firstName}
                  onChange={(e) =>
                    setNewUser({ ...newUser, firstName: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label">Last Name</label>
                <input
                  required
                  className="input"
                  value={newUser.lastName}
                  onChange={(e) =>
                    setNewUser({ ...newUser, lastName: e.target.value })
                  }
                />
              </div>
            </div>
            <div>
              <label className="label">Email</label>
              <input
                type="email"
                required
                className="input"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Role</label>
              <select
                className="input"
                value={newUser.roleName}
                onChange={(e) =>
                  setNewUser({ ...newUser, roleName: e.target.value })
                }
              >
                {roles.map((r) => (
                  <option key={r._id} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Initial Password</label>
              <input
                type="password"
                required
                minLength={8}
                className="input"
                value={newUser.password}
                onChange={(e) =>
                  setNewUser({ ...newUser, password: e.target.value })
                }
              />
            </div>
            <button className="btn-primary w-full">Create User</button>
          </form>

          <div className="card overflow-hidden lg:col-span-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase dark:bg-slate-800">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {u.firstName} {u.lastName}
                        </div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={u.roleName} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={u.isActive ? 'ACTIVE' : 'SUSPENDED'} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => toggleUserActive(u)}
                          className="btn-secondary px-2.5 py-1 text-xs"
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'roles' && (
        <div className="space-y-4">
          {roles.map((r) => (
            <div key={r._id} className="card p-5">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-indigo-600" />
                <h3 className="font-bold">{r.name}</h3>
                <span className="text-xs text-slate-500">— {r.description}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {permissions.map((p) => {
                  const active = r.permissionCodes.includes(p.code);
                  return (
                    <button
                      key={p._id}
                      onClick={() => toggleRolePerm(r, p.code)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-mono transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                          : 'border-slate-200 text-slate-500 dark:border-slate-800'
                      }`}
                    >
                      {p.code}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'settings' && (
        <form onSubmit={saveSettings} className="card space-y-4 p-6">
          <h3 className="flex items-center gap-2 font-bold">
            <Settings className="h-4 w-4 text-indigo-600" /> Configurable University Rules
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {settings.map((s, idx) => (
              <div key={s.key}>
                <label className="label">{s.key}</label>
                {typeof s.value === 'boolean' ? (
                  <select
                    className="input"
                    value={String(s.value)}
                    onChange={(e) => {
                      const copy = [...settings];
                      copy[idx] = { ...s, value: e.target.value === 'true' };
                      setSettings(copy);
                    }}
                  >
                    <option value="true">Enabled (true)</option>
                    <option value="false">Disabled (false)</option>
                  </select>
                ) : (
                  <input
                    className="input"
                    type={typeof s.value === 'number' ? 'number' : 'text'}
                    value={String(s.value)}
                    onChange={(e) => {
                      const copy = [...settings];
                      copy[idx] = {
                        ...s,
                        value:
                          typeof s.value === 'number'
                            ? Number(e.target.value)
                            : e.target.value
                      };
                      setSettings(copy);
                    }}
                  />
                )}
                <p className="mt-1 text-[11px] text-slate-500">{s.description}</p>
              </div>
            ))}
          </div>
          <button className="btn-primary">Save Settings</button>
        </form>
      )}

      {tab === 'audit' && (
        <div className="card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <Activity className="h-4 w-4 text-indigo-600" />
            <h3 className="font-bold">Security & Administrative Audit Logs</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.map((a) => (
                  <tr key={a._id}>
                    <td className="px-4 py-2.5 text-slate-500">
                      {new Date(a.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5">
                      {a.actorEmail || 'System'} ({a.actorRole || 'N/A'})
                    </td>
                    <td className="px-4 py-2.5 font-mono font-bold">{a.action}</td>
                    <td className="px-4 py-2.5">{a.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={auditPage}
            pages={auditPages}
            total={auditTotal}
            onPageChange={setAuditPage}
          />
        </div>
      )}

      {tab === 'backups' && (
        <div className="card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-bold">
                <Database className="h-4 w-4 text-indigo-600" /> MongoDB JSON Snapshot Backups
              </h3>
              <p className="text-xs text-slate-500">
                Generate on-demand full database backups and download encrypted-at-rest archives.
              </p>
            </div>
            <button onClick={createBackup} className="btn-primary text-xs">
              Create Database Backup Now
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {backups.map((b) => (
              <div
                key={b.filename}
                className="flex items-center justify-between py-3 text-sm"
              >
                <div>
                  <p className="font-mono text-xs font-bold">{b.filename}</p>
                  <p className="text-xs text-slate-500">
                    {(b.sizeBytes / 1024).toFixed(1)} KB •{' '}
                    {new Date(b.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() =>
                    api.downloadFile(
                      `/admin/backups/${encodeURIComponent(b.filename)}/download`,
                      b.filename
                    )
                  }
                  className="btn-secondary text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
              </div>
            ))}
            {backups.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">
                No backups created yet.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
