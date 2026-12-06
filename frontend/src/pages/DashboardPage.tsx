import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  FileCheck2,
  Clock,
  BookOpen,
  CreditCard,
  AlertTriangle,
  GraduationCap,
  Download,
  ArrowRight,
  CheckCircle2
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { LoadingSpinner, StatCard, StatusBadge } from '../components/ui/Common';

const PIE_COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444'];

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/reports/dashboard')
      .then(setData)
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) return <LoadingSpinner text="Loading live dashboard..." />;
  if (!data) return null;

  // ---------------- STUDENT DASHBOARD ----------------
  if (user?.roleName === 'STUDENT') {
    const {
      student,
      currentSemester,
      latestApplication,
      feeSummary,
      currentRegistration,
      registrationHistory,
      documentsSummary
    } = data;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Welcome back, {user.firstName}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {currentSemester
                ? `Active Session: ${currentSemester.academicYearId?.label || ''} — ${currentSemester.name}`
                : 'No active semester configured'}
            </p>
          </div>
          {student && currentRegistration && (
            <button
              onClick={() =>
                api.downloadFile(
                  `/registrations/${currentRegistration._id}/confirmation-pdf`,
                  `Registration-${student.registrationNumber}.pdf`
                )
              }
              className="btn-primary"
            >
              <Download className="h-4 w-4" /> Registration Confirmation PDF
            </button>
          )}
        </div>

        {!student ? (
          <div className="card border-indigo-200 bg-indigo-50/40 p-6 dark:border-indigo-900 dark:bg-indigo-950/20">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {latestApplication
                    ? `Admission Application (${latestApplication.applicationNumber})`
                    : 'Start Your University Admission Application'}
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {latestApplication
                    ? `Current status: ${latestApplication.status}. Upload required documents and monitor approval from the Admissions portal.`
                    : 'Complete your online admission application and upload your academic certificates to receive a Student Registration Number.'}
                </p>
              </div>
              <Link to="/admissions" className="btn-primary">
                {latestApplication ? 'View Application' : 'Apply Now'}{' '}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Registration No."
                value={student.registrationNumber}
                sublabel={student.programmeId?.name}
                icon={<GraduationCap className="h-5 w-5" />}
                accent="indigo"
              />
              <StatCard
                label="Semester Registration"
                value={
                  currentRegistration
                    ? currentRegistration.status.replace(/_/g, ' ')
                    : 'NOT REGISTERED'
                }
                sublabel={
                  currentRegistration
                    ? `${currentRegistration.totalCredits} credit units`
                    : 'Select courses to register'
                }
                icon={<CheckCircle2 className="h-5 w-5" />}
                accent={
                  currentRegistration?.status === 'APPROVED' ? 'emerald' : 'amber'
                }
              />
              <StatCard
                label="Fee Balance"
                value={
                  feeSummary
                    ? `${feeSummary.currency} ${feeSummary.outstandingBalance.toFixed(2)}`
                    : 'N/A'
                }
                sublabel={
                  feeSummary
                    ? `${feeSummary.clearancePercentage}% cleared (min ${feeSummary.minRequiredClearancePercent}%)`
                    : ''
                }
                icon={<CreditCard className="h-5 w-5" />}
                accent={feeSummary?.isCleared ? 'emerald' : 'rose'}
              />
              <StatCard
                label="Documents Verified"
                value={`${documentsSummary.approved}/${documentsSummary.total}`}
                sublabel={`${documentsSummary.pending} pending review`}
                icon={<FileCheck2 className="h-5 w-5" />}
                accent="sky"
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="card p-5 lg:col-span-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Student Profile Summary
                </h3>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Faculty</dt>
                    <dd className="font-medium text-right">
                      {student.facultyId?.name}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Department</dt>
                    <dd className="font-medium text-right">
                      {student.departmentId?.name}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Year of Study</dt>
                    <dd className="font-medium">Year {student.yearOfStudy}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Academic Status</dt>
                    <dd>
                      <StatusBadge status={student.academicStatus} />
                    </dd>
                  </div>
                </dl>
                <div className="mt-5 flex gap-2">
                  <Link to="/registration" className="btn-primary flex-1 text-xs">
                    Course Registration
                  </Link>
                  <Link to="/finance" className="btn-secondary flex-1 text-xs">
                    View Fees
                  </Link>
                </div>
              </div>

              <div className="card overflow-hidden lg:col-span-2">
                <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Registration History
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Academic Year</th>
                        <th className="px-4 py-3">Semester</th>
                        <th className="px-4 py-3">Credits</th>
                        <th className="px-4 py-3">Confirmation</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {registrationHistory.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-4 py-6 text-center text-slate-500"
                          >
                            No semester registrations recorded yet.
                          </td>
                        </tr>
                      ) : (
                        registrationHistory.map((r: any) => (
                          <tr key={r._id}>
                            <td className="px-4 py-3 font-medium">
                              {r.academicYearId?.label}
                            </td>
                            <td className="px-4 py-3">{r.semesterId?.name}</td>
                            <td className="px-4 py-3">{r.totalCredits}</td>
                            <td className="px-4 py-3 font-mono text-xs">
                              {r.confirmationNumber || '—'}
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={r.status} />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // ---------------- LECTURER DASHBOARD ----------------
  if (user?.roleName === 'LECTURER') {
    const { stats, assignedCourses, currentSemester } = data;
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Lecturer Portal — {user.firstName} {user.lastName}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {currentSemester
              ? `Current Semester: ${currentSemester.name}`
              : 'Academic Overview'}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            label="Assigned Courses"
            value={stats.assignedCourses}
            icon={<BookOpen className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Enrolled Students (Current Sem)"
            value={stats.totalEnrolledStudents}
            icon={<Users className="h-5 w-5" />}
            accent="emerald"
          />
        </div>
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold">My Assigned Courses</h3>
            <Link to="/academics" className="btn-primary text-xs">
              Open Class Lists
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {assignedCourses.map((c: any) => (
              <div
                key={c._id}
                className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {c.code}
                  </span>
                  <span className="text-xs text-slate-500">
                    {c.creditUnits} Credits
                  </span>
                </div>
                <p className="mt-1 font-semibold">{c.title}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {c.departmentId?.name}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- ADMIN / REGISTRAR / FINANCE DASHBOARD ----------------
  const { stats, charts, recentActivities, currentSemester } = data;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Institutional Operations Dashboard
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {currentSemester
              ? `Current Session: ${currentSemester.academicYearId?.label || ''} — ${currentSemester.name} (${currentSemester.registrationOpen ? 'Registration Open' : 'Registration Closed'})`
              : 'Configure an active semester in Academics'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admissions" className="btn-secondary text-xs">
            Review Applications ({stats.pendingApplications})
          </Link>
          <Link to="/reports" className="btn-primary text-xs">
            Reports & Exports
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Students"
          value={stats.totalStudents}
          sublabel={`${stats.approvedSemesterRegistrations} registered this sem`}
          icon={<Users className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label="Pending Applications"
          value={stats.pendingApplications}
          sublabel={`${stats.approvedApplications} approved / ${stats.totalApplications} total`}
          icon={<Clock className="h-5 w-5" />}
          accent="amber"
        />
        <StatCard
          label="Verified Revenue"
          value={`$${Number(stats.totalVerifiedRevenue || 0).toLocaleString()}`}
          sublabel={`${stats.pendingPayments} payments awaiting check`}
          icon={<CreditCard className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          label="Outstanding Balances"
          value={stats.studentsWithOutstandingFees}
          sublabel={`${stats.activeProgrammes} active programmes`}
          icon={<AlertTriangle className="h-5 w-5" />}
          accent="rose"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
            Students Registered per Faculty
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.studentsByFaculty}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
            Semester Reg Status
          </h3>
          <div className="h-64 w-full">
            {charts.semesterRegistrationsByStatus?.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.semesterRegistrationsByStatus}
                    dataKey="count"
                    nameKey="status"
                    innerRadius={45}
                    outerRadius={80}
                    paddingAngle={4}
                  >
                    {charts.semesterRegistrationsByStatus.map(
                      (_entry: unknown, idx: number) => (
                        <Cell
                          key={idx}
                          fill={PIE_COLORS[idx % PIE_COLORS.length]}
                        />
                      )
                    )}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No registrations yet for this semester
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Recent System Activity & Audit Trail
          </h3>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {recentActivities.map((act: any) => (
            <div
              key={act._id}
              className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
            >
              <div>
                <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {act.action}
                </span>
                <span className="text-slate-700 dark:text-slate-200">
                  {act.description}
                </span>
              </div>
              <span className="text-xs text-slate-400">
                {act.actorEmail || 'System'} •{' '}
                {new Date(act.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
