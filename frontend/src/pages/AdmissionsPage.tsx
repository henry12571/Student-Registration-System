import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Eye,
  Plus,
  Send,
  Search,
  FileText,
  Upload
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import {
  AcademicYear,
  ApplicationRecord,
  Programme,
  StudentDocumentRecord
} from '../types';
import {
  ConfirmDialog,
  LoadingSpinner,
  Modal,
  Pagination,
  StatusBadge
} from '../components/ui/Common';

const AFRICAN_NIN_FORMATS: Record<
  string,
  { label: string; placeholder: string; regex: RegExp; hint: string }
> = {
  Uganda: {
    label: 'Uganda (NIN)',
    placeholder: 'CM98012104567K',
    regex: /^[A-Z]{2}[0-9A-Z]{12}$/i,
    hint: '14 characters (e.g. CM98012104567K or CF99012104567A)'
  },
  Kenya: {
    label: 'Kenya (National ID)',
    placeholder: '34567890',
    regex: /^[0-9]{7,9}$/,
    hint: '7 to 9 digits (e.g. 34567890)'
  },
  Nigeria: {
    label: 'Nigeria (NIN)',
    placeholder: '12345678901',
    regex: /^[0-9]{11}$/,
    hint: '11 digits (e.g. 12345678901)'
  },
  Rwanda: {
    label: 'Rwanda (NID)',
    placeholder: '1199880012345678',
    regex: /^[0-9]{16}$/,
    hint: '16 digits (e.g. 1199880012345678)'
  },
  Tanzania: {
    label: 'Tanzania (NIDA)',
    placeholder: '19980101123450000123',
    regex: /^[0-9]{20}$/,
    hint: '20 digits (e.g. 19980101123450000123)'
  },
  Ghana: {
    label: 'Ghana (Ghana Card)',
    placeholder: 'GHA-123456789-0',
    regex: /^GHA-[0-9]{9}-[0-9]$/i,
    hint: 'Format: GHA-XXXXXXXXX-X'
  },
  'South Africa': {
    label: 'South Africa (ID)',
    placeholder: '9801015009087',
    regex: /^[0-9]{13}$/,
    hint: '13 digits (YYMMDDSSSSCAZ)'
  },
  'Other African Country': {
    label: 'Other African Country',
    placeholder: 'Enter National ID / NIN',
    regex: /^[A-Z0-9-]{5,25}$/i,
    hint: '5 to 25 alphanumeric characters'
  }
};

export const AdmissionsPage: React.FC = () => {
  const { user, student, refreshMe } = useAuth();
  const { showToast } = useToast();
  const isReviewer =
    user?.roleName === 'ADMIN' || user?.roleName === 'REGISTRAR';

  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [inspectApp, setInspectApp] = useState<{
    application: ApplicationRecord;
    documents: StudentDocumentRecord[];
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [confirmDecision, setConfirmDecision] = useState<
    'APPROVED' | 'REJECTED' | null
  >(null);
  const [submitting, setSubmitting] = useState(false);

  const [ninCountry, setNinCountry] = useState<string>('Uganda');
  const [originalResultsFile, setOriginalResultsFile] = useState<File | null>(null);
  const [nationalIdFile, setNationalIdFile] = useState<File | null>(null);

  // Student application form state
  const [form, setForm] = useState({
    programmeId: '',
    intakeAcademicYearId: '',
    studyMode: 'FULL_TIME',
    firstName: user?.firstName || '',
    middleName: '',
    lastName: user?.lastName || '',
    gender: 'FEMALE',
    dateOfBirth: '2005-01-15',
    nationality: '',
    nationalIdNumber: '',
    email: user?.email || '',
    phone: user?.phone || '',
    physicalAddress: '',
    city: '',
    country: '',
    emName: '',
    emRel: '',
    emPhone: '',
    instName: '',
    qualification: '',
    yearCompleted: 2025,
    gradeOrGpa: '',
    statementOfPurpose: ''
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '15',
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {})
      });
      const [appRes, progs, years] = await Promise.all([
        api.get<{
          items: ApplicationRecord[];
          total: number;
          pages: number;
        }>(`/applications?${qs}`),
        api.get<Programme[]>('/academic/programmes?activeOnly=true'),
        api.get<AcademicYear[]>('/academic/academic-years')
      ]);
      setApplications(appRes.items);
      setTotal(appRes.total);
      setPages(appRes.pages);
      setProgrammes(progs);
      setAcademicYears(years);
      setForm((prev) => ({
        ...prev,
        programmeId: prev.programmeId || progs[0]?._id || '',
        intakeAcademicYearId:
          prev.intakeAcademicYearId ||
          years.find((y) => y.isCurrent)?._id ||
          years[0]?._id ||
          ''
      }));
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveAndSubmit = async (submitNow: boolean) => {
    const ninRule = AFRICAN_NIN_FORMATS[ninCountry] || AFRICAN_NIN_FORMATS['Other African Country'];
    if (!ninRule.regex.test(form.nationalIdNumber.trim())) {
      showToast(`Invalid ${ninRule.label} format. Expected: ${ninRule.hint}`, 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        programmeId: form.programmeId,
        intakeAcademicYearId: form.intakeAcademicYearId,
        studyMode: form.studyMode,
        personalInfo: {
          firstName: form.firstName,
          middleName: form.middleName || undefined,
          lastName: form.lastName,
          gender: form.gender,
          dateOfBirth: form.dateOfBirth,
          nationality: form.nationality,
          nationalIdNumber: form.nationalIdNumber
        },
        contactInfo: {
          email: form.email,
          phone: form.phone,
          physicalAddress: form.physicalAddress,
          city: form.city,
          country: form.country
        },
        emergencyContact: {
          fullName: form.emName,
          relationship: form.emRel,
          phone: form.emPhone
        },
        academicHistory: [
          {
            institutionName: form.instName,
            qualification: form.qualification,
            yearCompleted: Number(form.yearCompleted),
            gradeOrGpa: form.gradeOrGpa
          }
        ],
        statementOfPurpose: form.statementOfPurpose || undefined
      };

      const created = await api.post<ApplicationRecord>('/applications', payload);

      if (originalResultsFile) {
        const fd = new FormData();
        fd.append('documentType', 'ACADEMIC_CERTIFICATE');
        fd.append('applicationId', created._id);
        fd.append('file', originalResultsFile);
        await api.upload('/documents/upload', fd);
      }
      if (nationalIdFile) {
        const fd = new FormData();
        fd.append('documentType', 'NATIONAL_ID');
        fd.append('applicationId', created._id);
        fd.append('file', nationalIdFile);
        await api.upload('/documents/upload', fd);
      }

      if (submitNow) {
        await api.post(`/applications/${created._id}/submit`);
        showToast('Admission application submitted for Registrar review!', 'success');
      } else {
        showToast('Draft application saved.', 'success');
      }
      setCreateOpen(false);
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Error saving', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitDraft = async (id: string) => {
    try {
      await api.post(`/applications/${id}/submit`);
      showToast('Application submitted successfully!', 'success');
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Submit failed', 'error');
    }
  };

  const openInspect = async (id: string) => {
    try {
      const res = await api.get<{
        application: ApplicationRecord;
        documents: StudentDocumentRecord[];
      }>(`/applications/${id}`);
      setInspectApp(res);
      setReviewNotes(res.application.reviewNotes || '');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load', 'error');
    }
  };

  const handleReviewDecision = async () => {
    if (!inspectApp || !confirmDecision) return;
    setSubmitting(true);
    try {
      const res = await api.post<{
        application: ApplicationRecord;
        student: { registrationNumber: string } | null;
      }>(`/applications/${inspectApp.application._id}/review`, {
        decision: confirmDecision,
        reviewNotes
      });
      showToast(
        confirmDecision === 'APPROVED'
          ? `Application approved! Assigned Reg No: ${res.student?.registrationNumber}`
          : 'Application rejected and applicant notified.',
        'success'
      );
      setConfirmDecision(null);
      setInspectApp(null);
      await refreshMe();
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Review failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Student Admissions & Applications
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isReviewer
              ? 'Verify applicant biodata, inspect uploaded credentials, and approve or reject admissions.'
              : 'Submit your online admission application and track your admission number status.'}
          </p>
        </div>

        {!isReviewer && !student && applications.length === 0 && (
          <button onClick={() => setCreateOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> New Admission Application
          </button>
        )}
      </div>

      {student && (
        <div className="card border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <div className="text-sm">
              <span className="font-bold">Admitted Student:</span> Registration
              Number{' '}
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                {student.registrationNumber}
              </span>{' '}
              — {student.programmeId?.name}
            </div>
          </div>
        </div>
      )}

      {isReviewer && (
        <div className="card flex flex-wrap items-center gap-3 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search app number, name, email, national ID..."
              className="input pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="input w-auto min-w-[170px]"
          >
            <option value="">All Statuses</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      )}

      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">App No.</th>
                    <th className="px-4 py-3">Applicant</th>
                    <th className="px-4 py-3">Programme</th>
                    <th className="px-4 py-3">Intake</th>
                    <th className="px-4 py-3">Reg. Number</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {applications.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-slate-500"
                      >
                        No applications found.
                      </td>
                    </tr>
                  ) : (
                    applications.map((a) => (
                      <tr key={a._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-mono text-xs font-semibold">
                          {a.applicationNumber}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium">
                            {a.personalInfo.firstName} {a.personalInfo.lastName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {a.contactInfo.email}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {a.programmeId?.code} — {a.programmeId?.name}
                        </td>
                        <td className="px-4 py-3">
                          {a.intakeAcademicYearId?.label}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                          {a.generatedRegistrationNumber || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-2">
                            <button
                              onClick={() => openInspect(a._id)}
                              className="btn-secondary px-2.5 py-1.5 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" /> Inspect
                            </button>
                            {!isReviewer && a.status === 'DRAFT' && (
                              <button
                                onClick={() => handleSubmitDraft(a._id)}
                                className="btn-primary px-2.5 py-1.5 text-xs"
                              >
                                <Send className="h-3.5 w-3.5" /> Submit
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

      {/* Create Application Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Online Admission Application"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="label">Programme of Study</label>
              <select
                className="input"
                value={form.programmeId}
                onChange={(e) => setForm({ ...form, programmeId: e.target.value })}
              >
                {programmes.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.code} — {p.name} ({p.level})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Intake Academic Year</label>
              <select
                className="input"
                value={form.intakeAcademicYearId}
                onChange={(e) =>
                  setForm({ ...form, intakeAcademicYearId: e.target.value })
                }
              >
                {academicYears.map((y) => (
                  <option key={y._id} value={y._id}>
                    {y.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label">First Name</label>
              <input
                className="input"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Middle Name</label>
              <input
                className="input"
                value={form.middleName}
                onChange={(e) => setForm({ ...form, middleName: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Last Name</label>
              <input
                className="input"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Gender</label>
              <select
                className="input"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div>
              <label className="label">Date of Birth</label>
              <input
                type="date"
                className="input"
                value={form.dateOfBirth}
                onChange={(e) =>
                  setForm({ ...form, dateOfBirth: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Nationality</label>
              <input
                className="input"
                value={form.nationality}
                onChange={(e) =>
                  setForm({ ...form, nationality: e.target.value })
                }
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label">NIN / ID Country Format</label>
              <select
                className="input"
                value={ninCountry}
                onChange={(e) => setNinCountry(e.target.value)}
              >
                {Object.entries(AFRICAN_NIN_FORMATS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">National ID / NIN Number</label>
              <input
                className="input"
                placeholder={
                  (AFRICAN_NIN_FORMATS[ninCountry] || AFRICAN_NIN_FORMATS['Other African Country'])
                    .placeholder
                }
                value={form.nationalIdNumber}
                onChange={(e) =>
                  setForm({ ...form, nationalIdNumber: e.target.value })
                }
              />
              <p className="mt-1 text-[11px] text-slate-500">
                {(AFRICAN_NIN_FORMATS[ninCountry] || AFRICAN_NIN_FORMATS['Other African Country']).hint}
              </p>
            </div>
            <div>
              <label className="label">Email</label>
              <input
                className="input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Phone</label>
              <input
                className="input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Physical Address</label>
              <input
                className="input"
                value={form.physicalAddress}
                onChange={(e) =>
                  setForm({ ...form, physicalAddress: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">City</label>
              <input
                className="input"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Country</label>
              <input
                className="input"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label">Emergency Contact Name</label>
              <input
                className="input"
                value={form.emName}
                onChange={(e) => setForm({ ...form, emName: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Relationship</label>
              <input
                className="input"
                value={form.emRel}
                onChange={(e) => setForm({ ...form, emRel: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Emergency Phone</label>
              <input
                className="input"
                value={form.emPhone}
                onChange={(e) => setForm({ ...form, emPhone: e.target.value })}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="label">Previous School / Institution</label>
              <input
                className="input"
                value={form.instName}
                onChange={(e) => setForm({ ...form, instName: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Qualification</label>
              <input
                className="input"
                value={form.qualification}
                onChange={(e) =>
                  setForm({ ...form, qualification: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Grade / GPA</label>
              <input
                className="input"
                value={form.gradeOrGpa}
                onChange={(e) =>
                  setForm({ ...form, gradeOrGpa: e.target.value })
                }
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div>
              <label className="label flex items-center gap-1.5">
                <Upload className="h-3.5 w-3.5 text-indigo-600" />
                Original Results / Transcript (Secondary, Degree, Masters)
              </label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={(e) => setOriginalResultsFile(e.target.files?.[0] || null)}
                className="input py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <Upload className="h-3.5 w-3.5 text-indigo-600" />
                Original National ID / NIN Scan
              </label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={(e) => setNationalIdFile(e.target.files?.[0] || null)}
                className="input py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSaveAndSubmit(false)}
              className="btn-secondary"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSaveAndSubmit(true)}
              className="btn-primary"
            >
              <Send className="h-4 w-4" /> Submit Application
            </button>
          </div>
        </div>
      </Modal>

      {/* Inspect & Review Modal */}
      <Modal
        open={Boolean(inspectApp)}
        onClose={() => setInspectApp(null)}
        title={`Application ${inspectApp?.application.applicationNumber || ''}`}
        maxWidth="max-w-3xl"
      >
        {inspectApp && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <div>
                <p className="font-bold">
                  {inspectApp.application.personalInfo.firstName}{' '}
                  {inspectApp.application.personalInfo.lastName}
                </p>
                <p className="text-xs text-slate-500">
                  {inspectApp.application.programmeId?.name} •{' '}
                  {inspectApp.application.contactInfo.email}
                </p>
              </div>
              <StatusBadge status={inspectApp.application.status} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="label">Personal & National ID</p>
                <p>
                  {inspectApp.application.personalInfo.gender} •{' '}
                  {inspectApp.application.personalInfo.nationality}
                </p>
                <p className="font-mono text-xs text-slate-500">
                  ID: {inspectApp.application.personalInfo.nationalIdNumber}
                </p>
              </div>
              <div>
                <p className="label">Emergency Contact</p>
                <p>
                  {inspectApp.application.emergencyContact.fullName} (
                  {inspectApp.application.emergencyContact.relationship})
                </p>
                <p className="text-xs text-slate-500">
                  {inspectApp.application.emergencyContact.phone}
                </p>
              </div>
            </div>

            <div>
              <p className="label">Academic Qualifications</p>
              {inspectApp.application.academicHistory.map((h, i) => (
                <div
                  key={i}
                  className="rounded border border-slate-200 p-2.5 text-xs dark:border-slate-700"
                >
                  <span className="font-semibold">{h.institutionName}</span> —{' '}
                  {h.qualification} ({h.yearCompleted}) • Grade: {h.gradeOrGpa}
                </div>
              ))}
            </div>

            <div>
              <p className="label">Uploaded Documents</p>
              {inspectApp.documents.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No documents uploaded yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {inspectApp.documents.map((d) => (
                    <div
                      key={d._id}
                      className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs dark:border-slate-700"
                    >
                      <span className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-indigo-500" />
                        {d.documentType}: {d.originalName}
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

            {isReviewer &&
              ['SUBMITTED', 'UNDER_REVIEW'].includes(
                inspectApp.application.status
              ) && (
                <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <div>
                    <label className="label">Reviewer Notes / Reason</label>
                    <textarea
                      rows={2}
                      className="input"
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder="Enter verification notes or rejection reason..."
                    />
                  </div>
                  <div className="flex justify-end gap-3">
                    <button
                      onClick={() => setConfirmDecision('REJECTED')}
                      className="btn-danger"
                    >
                      <XCircle className="h-4 w-4" /> Reject Application
                    </button>
                    <button
                      onClick={() => setConfirmDecision('APPROVED')}
                      className="btn-success"
                    >
                      <CheckCircle2 className="h-4 w-4" /> Approve & Generate Reg No.
                    </button>
                  </div>
                </div>
              )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDecision)}
        title={
          confirmDecision === 'APPROVED'
            ? 'Approve Admission Application?'
            : 'Reject Admission Application?'
        }
        description={
          confirmDecision === 'APPROVED'
            ? 'This will generate a unique Student Registration Number, create an active Student record, and notify the applicant.'
            : 'This will mark the application as REJECTED and send your review notes to the applicant.'
        }
        variant={confirmDecision === 'APPROVED' ? 'success' : 'danger'}
        confirmLabel={confirmDecision === 'APPROVED' ? 'Approve & Admit' : 'Reject'}
        loading={submitting}
        onCancel={() => setConfirmDecision(null)}
        onConfirm={handleReviewDecision}
      />
    </div>
  );
};
