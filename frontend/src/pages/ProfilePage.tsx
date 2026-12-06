import React, { useState } from 'react';
import { KeyRound, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';

export const ProfilePage: React.FC = () => {
  const { user, student, refreshMe } = useAuth();
  const { showToast } = useToast();

  const [phone, setPhone] = useState(student?.phone || user?.phone || '');
  const [address, setAddress] = useState(student?.physicalAddress || '');
  const [emName, setEmName] = useState(student?.emergencyContact?.fullName || '');
  const [emRel, setEmRel] = useState(student?.emergencyContact?.relationship || '');
  const [emPhone, setEmPhone] = useState(student?.emergencyContact?.phone || '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleUpdateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/students/me', {
        phone,
        physicalAddress: address,
        emergencyContact: {
          fullName: emName,
          relationship: emRel,
          phone: emPhone
        }
      });
      await refreshMe();
      showToast('Personal contact information updated', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      showToast('Password updated successfully', 'success');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
          My Account & Security Profile
        </h2>
        <p className="text-sm text-slate-500">
          View your verified academic identity and update permitted personal details.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4 p-6">
          <h3 className="font-bold">Account Details</h3>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Full Name</dt>
              <dd className="font-medium">
                {user?.firstName} {user?.lastName}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium">{user?.email}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Role</dt>
              <dd className="font-bold text-indigo-600">{user?.roleName}</dd>
            </div>
            {student && (
              <>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Registration Number</dt>
                  <dd className="font-mono font-bold">
                    {student.registrationNumber}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Programme</dt>
                  <dd className="font-medium">{student.programmeId?.name}</dd>
                </div>
              </>
            )}
          </dl>

          {student && (
            <form
              onSubmit={handleUpdateStudent}
              className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800"
            >
              <h4 className="text-xs font-bold uppercase text-slate-500">
                Update Permitted Contact Details
              </h4>
              <div>
                <label className="label">Phone Number</label>
                <input
                  className="input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Physical Address</label>
                <input
                  className="input"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="label">Emergency Name</label>
                  <input
                    className="input"
                    value={emName}
                    onChange={(e) => setEmName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Relation</label>
                  <input
                    className="input"
                    value={emRel}
                    onChange={(e) => setEmRel(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Em. Phone</label>
                  <input
                    className="input"
                    value={emPhone}
                    onChange={(e) => setEmPhone(e.target.value)}
                  />
                </div>
              </div>
              <button disabled={saving} className="btn-primary">
                <Save className="h-4 w-4" /> Save Contact Info
              </button>
            </form>
          )}
        </div>

        <form onSubmit={handlePasswordChange} className="card space-y-4 p-6">
          <h3 className="flex items-center gap-2 font-bold">
            <KeyRound className="h-4 w-4 text-indigo-600" /> Change Password
          </h3>
          <div>
            <label className="label">Current Password</label>
            <input
              type="password"
              required
              className="input"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="label">New Password</label>
            <input
              type="password"
              required
              className="input"
              placeholder="Min 8 chars, upper, lower & number"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <button disabled={saving} className="btn-primary">
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
};
