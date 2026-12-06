import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Download,
  AlertTriangle,
  Lock,
  Trash2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import { Course, FeeSummary, Semester } from '../types';
import {
  ConfirmDialog,
  LoadingSpinner,
  StatusBadge
} from '../components/ui/Common';

export const RegistrationPage: React.FC = () => {
  const { user, student } = useAuth();
  const { showToast } = useToast();
  const isStaff = user?.roleName === 'ADMIN' || user?.roleName === 'REGISTRAR';

  const [loading, setLoading] = useState(true);
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [eligibleData, setEligibleData] = useState<{
    semester: Semester;
    existingRegistration: any;
    feeSummary: FeeSummary;
    rules: {
      registrationOpen: boolean;
      deadlinePassed: boolean;
      minCreditsPerSemester: number;
      maxCreditsPerSemester: number;
    };
    courses: Course[];
  } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [approvalTarget, setApprovalTarget] = useState<{
    id: string;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const regs = await api.get<any[]>('/registrations');
      setRegistrations(regs);

      if (!isStaff && student) {
        const elig = await api.get<any>('/registrations/eligible-courses');
        setEligibleData(elig);
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load', 'error');
    } finally {
      setLoading(false);
    }
  }, [isStaff, student, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleCourse = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedCredits = (eligibleData?.courses || [])
    .filter((c) => selectedIds.includes(c._id))
    .reduce((sum, c) => sum + c.creditUnits, 0);

  const handleSubmitRegistration = async () => {
    if (!eligibleData) return;
    setSubmitting(true);
    try {
      await api.post('/registrations', {
        semesterId: eligibleData.semester._id,
        courseIds: selectedIds
      });
      showToast('Semester registration submitted for approval!', 'success');
      setSelectedIds([]);
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Registration failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDropCourse = async (regId: string, courseId: string) => {
    try {
      await api.post(`/registrations/${regId}/drop-course`, { courseId });
      showToast('Course dropped from registration', 'info');
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Drop failed', 'error');
    }
  };

  const handleStaffDecision = async () => {
    if (!approvalTarget) return;
    setSubmitting(true);
    try {
      await api.post(`/registrations/${approvalTarget.id}/approve`, {
        decision: approvalTarget.decision,
        rejectionReason:
          approvalTarget.decision === 'REJECTED' ? rejectionReason : undefined
      });
      showToast(`Registration ${approvalTarget.decision.toLowerCase()}`, 'success');
      setApprovalTarget(null);
      setRejectionReason('');
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Action failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  // ---------------- STUDENT VIEW ----------------
  if (!isStaff) {
    if (!student) {
      return (
        <div className="card p-8 text-center">
          <h2 className="text-lg font-bold">Admission Required First</h2>
          <p className="mt-2 text-sm text-slate-500">
            Semester course registration becomes available once your admission
            application is approved and a Registration Number is assigned.
          </p>
        </div>
      );
    }

    const canRegister =
      eligibleData &&
      eligibleData.rules.registrationOpen &&
      !eligibleData.rules.deadlinePassed &&
      eligibleData.feeSummary.isCleared &&
      eligibleData.existingRegistration?.status !== 'APPROVED';

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Semester Course Registration
          </h2>
          <p className="text-sm text-slate-500">
            {eligibleData?.semester.name} • Deadline:{' '}
            {eligibleData
              ? new Date(eligibleData.semester.registrationDeadline).toLocaleDateString()
              : 'N/A'}
          </p>
        </div>

        {eligibleData && !eligibleData.feeSummary.isCleared && (
          <div className="card border-rose-200 bg-rose-50/70 p-4 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="font-bold">Fee Clearance Required</p>
                <p className="mt-0.5">
                  You have verified {eligibleData.feeSummary.clearancePercentage}% of your
                  semester fees. At least{' '}
                  {eligibleData.feeSummary.minRequiredClearancePercent}% must be verified
                  by Finance before you can register.
                </p>
              </div>
            </div>
          </div>
        )}

        {eligibleData && (
          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h3 className="font-bold">Available Courses</h3>
                <p className="text-xs text-slate-500">
                  Allowed Credit Load: {eligibleData.rules.minCreditsPerSemester} –{' '}
                  {eligibleData.rules.maxCreditsPerSemester} units • Selected:{' '}
                  <span className="font-bold text-indigo-600">{selectedCredits}</span>
                </p>
              </div>
              <button
                disabled={!canRegister || selectedIds.length === 0 || submitting}
                onClick={handleSubmitRegistration}
                className="btn-primary"
              >
                {submitting ? 'Submitting...' : 'Submit Semester Registration'}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-4 py-3">Select</th>
                    <th className="px-4 py-3">Course</th>
                    <th className="px-4 py-3">Credits</th>
                    <th className="px-4 py-3">Prerequisites</th>
                    <th className="px-4 py-3">Seats</th>
                    <th className="px-4 py-3">Eligibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {eligibleData.courses.map((c) => {
                    const disabled =
                      !canRegister ||
                      !c.prerequisitesMet ||
                      c.isFull ||
                      c.isAlreadyRegistered;
                    return (
                      <tr key={c._id}>
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            disabled={disabled}
                            checked={
                              selectedIds.includes(c._id) || Boolean(c.isAlreadyRegistered)
                            }
                            onChange={() => toggleCourse(c._id)}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                            {c.code}
                          </div>
                          <div className="font-medium">{c.title}</div>
                        </td>
                        <td className="px-4 py-3">{c.creditUnits}</td>
                        <td className="px-4 py-3 text-xs">
                          {c.prerequisiteIds.length === 0
                            ? 'None'
                            : c.prerequisiteIds.map((p) => p.code).join(', ')}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {c.enrolledCount || 0} / {c.capacity}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {c.isAlreadyRegistered ? (
                            <StatusBadge status="REGISTERED" />
                          ) : !c.prerequisitesMet ? (
                            <span className="inline-flex items-center gap-1 text-rose-600">
                              <Lock className="h-3.5 w-3.5" /> Missing{' '}
                              {c.missingPrerequisites?.map((m) => m.code).join(', ')}
                            </span>
                          ) : c.isFull ? (
                            <span className="text-rose-600">Capacity Full</span>
                          ) : (
                            <span className="text-emerald-600">Eligible</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Registration History */}
        <div className="card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h3 className="font-bold">My Semester Registrations</h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {registrations.map((r) => (
              <div key={r._id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold">
                      {r.academicYearId?.label} — {r.semesterId?.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Total Credits: {r.totalCredits} • Confirmation:{' '}
                      <span className="font-mono">{r.confirmationNumber || 'Pending'}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={r.status} />
                    <button
                      onClick={() =>
                        api.downloadFile(
                          `/registrations/${r._id}/confirmation-pdf`,
                          `Registration-${student.registrationNumber}.pdf`
                        )
                      }
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" /> Confirmation PDF
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {r.courses?.map((cr: any) => (
                    <span
                      key={cr._id}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      <span className="font-mono font-bold">{cr.courseId?.code}</span>
                      <span>{cr.courseId?.title}</span>
                      {r.status !== 'APPROVED' && cr.status === 'REGISTERED' && (
                        <button
                          onClick={() => handleDropCourse(r._id, cr.courseId?._id)}
                          title="Drop course"
                          className="text-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- STAFF APPROVAL VIEW ----------------
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
          Semester Registration Approvals
        </h2>
        <p className="text-sm text-slate-500">
          Review student course loads, fee clearance status, and approve semester
          registrations.
        </p>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Semester</th>
                <th className="px-4 py-3">Courses & Credits</th>
                <th className="px-4 py-3">Fee Clearance</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {registrations.map((r) => (
                <tr key={r._id}>
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs font-bold text-indigo-600">
                      {r.studentId?.registrationNumber}
                    </div>
                    <div className="font-medium">{r.studentId?.fullName}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">{r.semesterId?.name}</td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-semibold">{r.totalCredits} Credits</div>
                    <div className="text-slate-500">
                      {r.courses?.map((c: any) => c.courseId?.code).join(', ')}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.feeCleared ? 'CLEARED' : 'PENDING'} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      {r.status !== 'APPROVED' && (
                        <>
                          <button
                            onClick={() =>
                              setApprovalTarget({ id: r._id, decision: 'APPROVED' })
                            }
                            className="btn-success px-2.5 py-1.5 text-xs"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            onClick={() =>
                              setApprovalTarget({ id: r._id, decision: 'REJECTED' })
                            }
                            className="btn-danger px-2.5 py-1.5 text-xs"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      <button
                        onClick={() =>
                          api.downloadFile(
                            `/registrations/${r._id}/confirmation-pdf`,
                            `Registration-${r.studentId?.registrationNumber}.pdf`
                          )
                        }
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <Download className="h-3.5 w-3.5" /> PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(approvalTarget)}
        title={
          approvalTarget?.decision === 'APPROVED'
            ? 'Approve Semester Registration?'
            : 'Return / Reject Registration?'
        }
        description={
          approvalTarget?.decision === 'APPROVED'
            ? 'Generates an official confirmation number and notifies the student.'
            : 'Enter a reason below to notify the student.'
        }
        variant={approvalTarget?.decision === 'APPROVED' ? 'success' : 'danger'}
        loading={submitting}
        onCancel={() => setApprovalTarget(null)}
        onConfirm={handleStaffDecision}
      />
      {approvalTarget?.decision === 'REJECTED' && (
        <div className="fixed bottom-6 left-1/2 z-[60] w-full max-w-md -translate-x-1/2 px-4">
          <input
            className="input shadow-lg"
            placeholder="Reason for returning registration (required)..."
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
          />
        </div>
      )}
    </div>
  );
};
