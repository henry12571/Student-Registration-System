import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import { LoadingSpinner, StatCard } from '../components/ui/Common';

export const ReportsPage: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/reports/dashboard')
      .then(setData)
      .catch((err) => showToast(err instanceof ApiError ? err.message : 'Error', 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  const { stats, charts } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Institutional Reports & Analytics
          </h2>
          <p className="text-sm text-slate-500">
            Real-time enrollment metrics and downloadable executive reports in PDF and Excel formats.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() =>
              api.downloadFile(
                '/reports/registrations/pdf',
                'SSRMS-Registration-Report.pdf'
              )
            }
            className="btn-primary text-xs"
          >
            <FileText className="h-4 w-4" /> Registration Report (PDF)
          </button>
          <button
            onClick={() =>
              api.downloadFile(
                '/reports/registrations/excel',
                'SSRMS-Registration-Report.xlsx'
              )
            }
            className="btn-secondary text-xs"
          >
            <FileSpreadsheet className="h-4 w-4" /> Registration Report (Excel)
          </button>
          <button
            onClick={() =>
              api.downloadFile(
                '/reports/outstanding-fees/excel',
                'SSRMS-Outstanding-Fees.xlsx'
              )
            }
            className="btn-secondary text-xs"
          >
            <Download className="h-4 w-4" /> Outstanding Fees (Excel)
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Registered Students"
          value={stats.totalStudents}
          icon={<FileText className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label="Awaiting Approval"
          value={stats.pendingApplications}
          icon={<FileText className="h-5 w-5" />}
          accent="amber"
        />
        <StatCard
          label="Incomplete Sem Reg"
          value={stats.incompleteRegistration}
          icon={<FileText className="h-5 w-5" />}
          accent="rose"
        />
        <StatCard
          label="Outstanding Fees"
          value={stats.studentsWithOutstandingFees}
          icon={<FileText className="h-5 w-5" />}
          accent="sky"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="mb-4 font-bold">Students per Programme</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.studentsByProgramme}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="code" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="mb-4 font-bold">Students per Year of Study</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.studentsByYear}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="year" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
