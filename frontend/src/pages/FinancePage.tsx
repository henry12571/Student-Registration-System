import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Download,
  Plus,
  CreditCard,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import {
  AcademicYear,
  FeeSummary,
  PaymentRecord,
  Programme,
  Semester,
  StudentProfile
} from '../types';
import {
  ConfirmDialog,
  LoadingSpinner,
  StatCard,
  StatusBadge
} from '../components/ui/Common';

export const FinancePage: React.FC = () => {
  const { user, student } = useAuth();
  const { showToast } = useToast();
  const isFinance = user?.roleName === 'ADMIN' || user?.roleName === 'FINANCE';

  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [feeStructures, setFeeStructures] = useState<any[]>([]);
  const [outstanding, setOutstanding] = useState<any[]>([]);
  const [studentsList, setStudentsList] = useState<StudentProfile[]>([]);
  const [summary, setSummary] = useState<FeeSummary | null>(null);

  const [tab, setTab] = useState<'payments' | 'structures' | 'outstanding'>('payments');
  const [payForm, setPayForm] = useState({
    studentId: '',
    semesterId: '',
    amount: '',
    paymentMethod: 'BANK_DEPOSIT',
    referenceNumber: '',
    notes: ''
  });
  const [fsForm, setFsForm] = useState({
    programmeId: '',
    academicYearId: '',
    semesterNumber: 1,
    tuitionFee: 1500,
    registrationFee: 100,
    technologyFee: 100,
    libraryFee: 50,
    examFee: 80,
    otherFees: 0
  });
  const [verifyTarget, setVerifyTarget] = useState<{
    id: string;
    action: 'verify' | 'reject';
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [payRes, sems, fsRes] = await Promise.all([
        api.get<PaymentRecord[]>('/finance/payments'),
        api.get<Semester[]>('/academic/semesters'),
        api.get<any[]>('/finance/fee-structures')
      ]);
      setPayments(payRes);
      setSemesters(sems);
      setFeeStructures(fsRes);

      const currSem = sems.find((s) => s.isCurrent) || sems[0];
      setPayForm((p) => ({ ...p, semesterId: p.semesterId || currSem?._id || '' }));

      if (isFinance) {
        const [progs, yrs, outRes, stRes] = await Promise.all([
          api.get<Programme[]>('/academic/programmes'),
          api.get<AcademicYear[]>('/academic/academic-years'),
          api.get<any[]>('/finance/outstanding-balances'),
          api.get<{ items: StudentProfile[] }>('/students?limit=100')
        ]);
        setProgrammes(progs);
        setYears(yrs);
        setOutstanding(outRes);
        setStudentsList(stRes.items);
        setPayForm((p) => ({
          ...p,
          studentId: p.studentId || stRes.items[0]?._id || ''
        }));
        setFsForm((p) => ({
          ...p,
          programmeId: p.programmeId || progs[0]?._id || '',
          academicYearId: p.academicYearId || yrs.find((y) => y.isCurrent)?._id || yrs[0]?._id || ''
        }));
      } else if (student && currSem) {
        const sumRes = await api.get<FeeSummary>(
          `/finance/summary?semesterId=${currSem._id}`
        );
        setSummary(sumRes);
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load', 'error');
    } finally {
      setLoading(false);
    }
  }, [isFinance, student, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/finance/payments', {
        ...payForm,
        studentId: isFinance ? payForm.studentId : undefined,
        amount: Number(payForm.amount)
      });
      showToast(
        'Payment recorded as PENDING. Verification by Finance Officer is required before clearance.',
        'info'
      );
      setPayForm((p) => ({ ...p, amount: '', referenceNumber: '', notes: '' }));
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Payment failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOrReject = async () => {
    if (!verifyTarget) return;
    setSubmitting(true);
    try {
      if (verifyTarget.action === 'verify') {
        await api.post(`/finance/payments/${verifyTarget.id}/verify`);
        showToast('Payment verified successfully!', 'success');
      } else {
        await api.post(`/finance/payments/${verifyTarget.id}/reject`, {
          rejectionReason: rejectReason || 'Reference mismatch'
        });
        showToast('Payment marked as rejected.', 'info');
      }
      setVerifyTarget(null);
      setRejectReason('');
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Action failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  if (!isFinance && !student) {
    return (
      <div className="card p-8 text-center">
        <h2 className="text-lg font-bold">Student Account Pending Admission</h2>
        <p className="mt-2 text-sm text-slate-500">
          Fee accounts and financial statements are activated once your admission is approved.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Tuition Fees & Financial Management
          </h2>
          <p className="text-sm text-slate-500">
            {isFinance
              ? 'Manage programme fee structures, verify student payments, and track outstanding balances.'
              : 'View your itemized tuition balance, submit payment receipts, and download statements.'}
          </p>
        </div>

        {!isFinance && student && (
          <button
            onClick={() =>
              api.downloadFile(
                '/finance/statement-pdf',
                `Statement-${student.registrationNumber}.pdf`
              )
            }
            className="btn-primary"
          >
            <Download className="h-4 w-4" /> Financial Statement PDF
          </button>
        )}
      </div>

      {!isFinance && summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Billed"
            value={`${summary.currency} ${summary.totalBilled.toFixed(2)}`}
            icon={<CreditCard className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Verified Paid"
            value={`${summary.currency} ${summary.verifiedPaid.toFixed(2)}`}
            sublabel={`${summary.clearancePercentage}% cleared`}
            icon={<CheckCircle2 className="h-5 w-5" />}
            accent="emerald"
          />
          <StatCard
            label="Pending Verification"
            value={`${summary.currency} ${summary.pendingAmount.toFixed(2)}`}
            icon={<AlertCircle className="h-5 w-5" />}
            accent="amber"
          />
          <StatCard
            label="Outstanding Balance"
            value={`${summary.currency} ${summary.outstandingBalance.toFixed(2)}`}
            icon={<AlertCircle className="h-5 w-5" />}
            accent={summary.outstandingBalance === 0 ? 'emerald' : 'rose'}
          />
        </div>
      )}

      {isFinance && (
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['payments', 'Payments & Verification'],
              ['structures', 'Fee Structures'],
              ['outstanding', `Outstanding Balances (${outstanding.length})`]
            ] as const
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
      )}

      {tab === 'payments' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={handleRecordPayment} className="card space-y-3 p-5">
            <h3 className="font-bold">Record Fee Payment</h3>
            <p className="text-xs text-slate-500">
              All submitted payments start as <span className="font-semibold">PENDING</span> until verified by a Finance Officer.
            </p>
            {isFinance && (
              <div>
                <label className="label">Student</label>
                <select
                  className="input"
                  value={payForm.studentId}
                  onChange={(e) => setPayForm({ ...payForm, studentId: e.target.value })}
                >
                  {studentsList.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.registrationNumber} — {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="label">Semester</label>
              <select
                className="input"
                value={payForm.semesterId}
                onChange={(e) => setPayForm({ ...payForm, semesterId: e.target.value })}
              >
                {semesters.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Amount (UGX)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                className="input"
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Payment Method</label>
              <select
                className="input"
                value={payForm.paymentMethod}
                onChange={(e) =>
                  setPayForm({ ...payForm, paymentMethod: e.target.value })
                }
              >
                <option value="BANK_DEPOSIT">Bank Deposit</option>
                <option value="MOBILE_MONEY">Mobile Money</option>
                <option value="CARD_GATEWAY_STUB">Online Card Gateway</option>
                <option value="CASH">Cashier Receipt</option>
                <option value="SCHOLARSHIP">Scholarship / Sponsorship</option>
              </select>
            </div>
            <div>
              <label className="label">Transaction Reference No.</label>
              <input
                required
                className="input"
                placeholder="e.g. BNK-992831"
                value={payForm.referenceNumber}
                onChange={(e) =>
                  setPayForm({ ...payForm, referenceNumber: e.target.value })
                }
              />
            </div>
            <div>
              <label className="label">Notes</label>
              <input
                className="input"
                value={payForm.notes}
                onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
              />
            </div>
            <button disabled={submitting} className="btn-primary w-full">
              <Plus className="h-4 w-4" /> Submit Payment Record
            </button>
          </form>

          <div className="card overflow-hidden lg:col-span-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-4 py-3">Receipt</th>
                    {isFinance && <th className="px-4 py-3">Student</th>}
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Method / Ref</th>
                    <th className="px-4 py-3">Status</th>
                    {isFinance && <th className="px-4 py-3 text-right">Verify</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payments.map((p) => (
                    <tr key={p._id}>
                      <td className="px-4 py-3 font-mono text-xs font-bold">
                        {p.receiptNumber}
                      </td>
                      {isFinance && (
                        <td className="px-4 py-3 text-xs">
                          <div className="font-mono font-bold text-indigo-600">
                            {p.studentId?.registrationNumber}
                          </div>
                          <div>{p.studentId?.fullName}</div>
                        </td>
                      )}
                      <td className="px-4 py-3 font-semibold">
                        {p.currency} {p.amount.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div>{p.paymentMethod.replace(/_/g, ' ')}</div>
                        <div className="font-mono text-slate-500">
                          {p.referenceNumber}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={p.status} />
                      </td>
                      {isFinance && (
                        <td className="px-4 py-3 text-right">
                          {p.status === 'PENDING' ? (
                            <div className="inline-flex gap-1.5">
                              <button
                                onClick={() =>
                                  setVerifyTarget({ id: p._id, action: 'verify' })
                                }
                                className="btn-success px-2.5 py-1 text-xs"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                              </button>
                              <button
                                onClick={() =>
                                  setVerifyTarget({ id: p._id, action: 'reject' })
                                }
                                className="btn-danger px-2.5 py-1 text-xs"
                              >
                                <XCircle className="h-3.5 w-3.5" /> Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Reviewed</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                  {payments.length === 0 && (
                    <tr>
                      <td
                        colSpan={isFinance ? 6 : 4}
                        className="py-8 text-center text-slate-500"
                      >
                        No payment transactions recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {isFinance && tab === 'structures' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/finance/fee-structures', {
                  ...fsForm,
                  semesterNumber: Number(fsForm.semesterNumber) as 1 | 2
                });
                showToast('Fee structure saved', 'success');
                loadData();
              } catch (err) {
                showToast(err instanceof ApiError ? err.message : 'Error', 'error');
              }
            }}
            className="card space-y-3 p-5"
          >
            <h3 className="font-bold">Configure Fee Structure</h3>
            <div>
              <label className="label">Programme</label>
              <select
                className="input"
                value={fsForm.programmeId}
                onChange={(e) => setFsForm({ ...fsForm, programmeId: e.target.value })}
              >
                {programmes.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Academic Year</label>
                <select
                  className="input"
                  value={fsForm.academicYearId}
                  onChange={(e) =>
                    setFsForm({ ...fsForm, academicYearId: e.target.value })
                  }
                >
                  {years.map((y) => (
                    <option key={y._id} value={y._id}>
                      {y.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Semester</label>
                <select
                  className="input"
                  value={fsForm.semesterNumber}
                  onChange={(e) =>
                    setFsForm({ ...fsForm, semesterNumber: Number(e.target.value) })
                  }
                >
                  <option value={1}>Semester 1</option>
                  <option value={2}>Semester 2</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Tuition</label>
                <input
                  type="number"
                  className="input"
                  value={fsForm.tuitionFee}
                  onChange={(e) =>
                    setFsForm({ ...fsForm, tuitionFee: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="label">Registration</label>
                <input
                  type="number"
                  className="input"
                  value={fsForm.registrationFee}
                  onChange={(e) =>
                    setFsForm({ ...fsForm, registrationFee: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="label">Technology</label>
                <input
                  type="number"
                  className="input"
                  value={fsForm.technologyFee}
                  onChange={(e) =>
                    setFsForm({ ...fsForm, technologyFee: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="label">Exam & Library</label>
                <input
                  type="number"
                  className="input"
                  value={fsForm.examFee}
                  onChange={(e) =>
                    setFsForm({ ...fsForm, examFee: Number(e.target.value) })
                  }
                />
              </div>
            </div>
            <button className="btn-primary w-full">Save Fee Structure</button>
          </form>

          <div className="card overflow-hidden lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3">Programme</th>
                  <th className="px-4 py-3">Year / Sem</th>
                  <th className="px-4 py-3">Tuition</th>
                  <th className="px-4 py-3">Total Fees</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {feeStructures.map((fs) => (
                  <tr key={fs._id}>
                    <td className="px-4 py-3 font-medium">
                      {fs.programmeId?.code} — {fs.programmeId?.name}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {fs.academicYearId?.label} (Sem {fs.semesterNumber})
                    </td>
                    <td className="px-4 py-3">
                      {fs.currency} {fs.tuitionFee}
                    </td>
                    <td className="px-4 py-3 font-bold">
                      {fs.currency} {fs.totalAmount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isFinance && tab === 'outstanding' && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h3 className="font-bold">Students with Outstanding Balances</h3>
            <button
              onClick={() =>
                api.downloadFile(
                  '/reports/outstanding-fees/excel',
                  'SSRMS-Outstanding-Fees.xlsx'
                )
              }
              className="btn-secondary text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Export Excel
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3">Reg No.</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Billed</th>
                  <th className="px-4 py-3">Verified Paid</th>
                  <th className="px-4 py-3">Balance Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {outstanding.map((o) => (
                  <tr key={o.studentId}>
                    <td className="px-4 py-3 font-mono text-xs font-bold">
                      {o.registrationNumber}
                    </td>
                    <td className="px-4 py-3">{o.fullName}</td>
                    <td className="px-4 py-3">
                      {o.currency} {o.totalBilled.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-emerald-600">
                      {o.currency} {o.verifiedPaid.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-bold text-rose-600">
                      {o.currency} {o.outstandingBalance.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(verifyTarget)}
        title={
          verifyTarget?.action === 'verify'
            ? 'Verify Student Payment?'
            : 'Reject Payment Record?'
        }
        description={
          verifyTarget?.action === 'verify'
            ? 'Confirming this payment updates the student fee clearance status and notifies the student.'
            : 'Rejecting this payment prevents it from counting toward fee clearance.'
        }
        variant={verifyTarget?.action === 'verify' ? 'success' : 'danger'}
        loading={submitting}
        onCancel={() => setVerifyTarget(null)}
        onConfirm={handleVerifyOrReject}
      />
      {verifyTarget?.action === 'reject' && (
        <div className="fixed bottom-6 left-1/2 z-[60] w-full max-w-md -translate-x-1/2 px-4">
          <input
            className="input shadow-lg"
            placeholder="Reason for rejecting payment..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
        </div>
      )}
    </div>
  );
};
