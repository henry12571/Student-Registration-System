import React, { useCallback, useEffect, useState } from 'react';
import { Search, Eye, Edit3, FileText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import { Faculty, Programme, StudentDocumentRecord, StudentProfile } from '../types';
import {
  LoadingSpinner,
  Modal,
  Pagination,
  StatusBadge
} from '../components/ui/Common';

export const StudentsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canEdit = user?.roleName === 'ADMIN' || user?.roleName === 'REGISTRAR';

  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [facultyFilter, setFacultyFilter] = useState('');
  const [programmeFilter, setProgrammeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [selected, setSelected] = useState<{
    student: StudentProfile;
    documents: StudentDocumentRecord[];
  } | null>(null);
  const [editing, setEditing] = useState<StudentProfile | null>(null);
  const [editForm, setEditForm] = useState({
    yearOfStudy: 1,
    academicStatus: 'ACTIVE',
    phone: '',
    physicalAddress: ''
  });
  const [saving, setSaving] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '15',
        ...(search ? { search } : {}),
        ...(facultyFilter ? { facultyId: facultyFilter } : {}),
        ...(programmeFilter ? { programmeId: programmeFilter } : {}),
        ...(statusFilter ? { academicStatus: statusFilter } : {})
      });
      const [res, facs, progs] = await Promise.all([
        api.get<{ items: StudentProfile[]; total: number; pages: number }>(
          `/students?${qs}`
        ),
        api.get<Faculty[]>('/academic/faculties'),
        api.get<Programme[]>('/academic/programmes')
      ]);
      setStudents(res.items);
      setTotal(res.total);
      setPages(res.pages);
      setFaculties(facs);
      setProgrammes(progs);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Load failed', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, search, facultyFilter, programmeFilter, statusFilter, showToast]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const viewProfile = async (id: string) => {
    try {
      const res = await api.get<{
        student: StudentProfile;
        documents: StudentDocumentRecord[];
      }>(`/students/${id}`);
      setSelected(res);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed', 'error');
    }
  };

  const openEdit = (s: StudentProfile) => {
    setEditing(s);
    setEditForm({
      yearOfStudy: s.yearOfStudy,
      academicStatus: s.academicStatus,
      phone: s.phone,
      physicalAddress: s.physicalAddress
    });
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await api.patch(`/students/${editing._id}`, {
        yearOfStudy: Number(editForm.yearOfStudy),
        academicStatus: editForm.academicStatus,
        phone: editForm.phone,
        physicalAddress: editForm.physicalAddress
      });
      showToast('Student record updated', 'success');
      setEditing(null);
      loadStudents();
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
          Centralized Student Records
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Search, filter, inspect, and maintain official student biodata and
          academic profiles.
        </p>
      </div>

      <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search Reg No, full name, or email..."
            className="input pl-9"
          />
        </div>
        <select
          className="input"
          value={facultyFilter}
          onChange={(e) => {
            setFacultyFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Faculties</option>
          {faculties.map((f) => (
            <option key={f._id} value={f._id}>
              {f.name}
            </option>
          ))}
        </select>
        <select
          className="input"
          value={programmeFilter}
          onChange={(e) => {
            setProgrammeFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Programmes</option>
          {programmes.map((p) => (
            <option key={p._id} value={p._id}>
              {p.code} — {p.name}
            </option>
          ))}
        </select>
        <select
          className="input"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="DEFERRED">Deferred</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="GRADUATED">Graduated</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Reg Number</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Programme</th>
                    <th className="px-4 py-3">Faculty</th>
                    <th className="px-4 py-3">Year</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {students.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-slate-500"
                      >
                        No matching student records found.
                      </td>
                    </tr>
                  ) : (
                    students.map((s) => (
                      <tr key={s._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                          {s.registrationNumber}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium">{s.fullName}</div>
                          <div className="text-xs text-slate-500">{s.email}</div>
                        </td>
                        <td className="px-4 py-3">{s.programmeId?.name}</td>
                        <td className="px-4 py-3 text-xs">{s.facultyId?.name}</td>
                        <td className="px-4 py-3">Year {s.yearOfStudy}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={s.academicStatus} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-2">
                            <button
                              onClick={() => viewProfile(s._id)}
                              className="btn-secondary px-2.5 py-1.5 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" /> View
                            </button>
                            {canEdit && (
                              <button
                                onClick={() => openEdit(s)}
                                className="btn-primary px-2.5 py-1.5 text-xs"
                              >
                                <Edit3 className="h-3.5 w-3.5" /> Edit
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              pages={pages}
              total={total}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* View Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Student Profile — ${selected?.student.registrationNumber || ''}`}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="label">Full Name</p>
                <p className="font-semibold">{selected.student.fullName}</p>
              </div>
              <div>
                <p className="label">Programme</p>
                <p>{selected.student.programmeId?.name}</p>
              </div>
              <div>
                <p className="label">Email & Phone</p>
                <p>
                  {selected.student.email} • {selected.student.phone}
                </p>
              </div>
              <div>
                <p className="label">Nationality & ID</p>
                <p>
                  {selected.student.nationality} ({selected.student.nationalIdNumber})
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="label">Physical Address</p>
                <p>{selected.student.physicalAddress}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="label">Emergency Contact</p>
                <p>
                  {selected.student.emergencyContact?.fullName} (
                  {selected.student.emergencyContact?.relationship}) —{' '}
                  {selected.student.emergencyContact?.phone}
                </p>
              </div>
            </div>

            <div>
              <p className="label">Uploaded Documents</p>
              {selected.documents.length === 0 ? (
                <p className="text-xs text-slate-500">No documents on file.</p>
              ) : (
                <div className="space-y-2">
                  {selected.documents.map((d) => (
                    <div
                      key={d._id}
                      className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs dark:border-slate-700"
                    >
                      <span className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-indigo-500" />
                        {d.documentType} — {d.originalName}
                      </span>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={d.status} />
                        <button
                          onClick={() =>
                            api.downloadFile(`/documents/${d._id}/file`, d.originalName)
                          }
                          className="text-indigo-600 hover:underline"
                        >
                          Download
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Update Record — ${editing?.registrationNumber || ''}`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={saveEdit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Year of Study</label>
              <input
                type="number"
                min={1}
                max={8}
                className="input"
                value={editForm.yearOfStudy}
                onChange={(e) =>
                  setEditForm({ ...editForm, yearOfStudy: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <label className="label">Academic Status</label>
              <select
                className="input"
                value={editForm.academicStatus}
                onChange={(e) =>
                  setEditForm({ ...editForm, academicStatus: e.target.value })
                }
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="DEFERRED">DEFERRED</option>
                <option value="SUSPENDED">SUSPENDED</option>
                <option value="GRADUATED">GRADUATED</option>
                <option value="WITHDRAWN">WITHDRAWN</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Phone</label>
            <input
              className="input"
              value={editForm.phone}
              onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Address</label>
            <input
              className="input"
              value={editForm.physicalAddress}
              onChange={(e) =>
                setEditForm({ ...editForm, physicalAddress: e.target.value })
              }
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
