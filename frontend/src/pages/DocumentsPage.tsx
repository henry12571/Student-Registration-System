import React, { useCallback, useEffect, useState } from 'react';
import {
  Upload,
  Download,
  CheckCircle2,
  XCircle,
  Trash2,
  FileText
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import { StudentDocumentRecord } from '../types';
import { LoadingSpinner, StatusBadge } from '../components/ui/Common';

export const DocumentsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isReviewer = user?.roleName === 'ADMIN' || user?.roleName === 'REGISTRAR';

  const [docs, setDocs] = useState<StudentDocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [docType, setDocType] = useState('NATIONAL_ID');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<StudentDocumentRecord[]>('/documents');
      setDocs(res);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Load failed', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      showToast('Please select a file first', 'error');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('documentType', docType);
      fd.append('file', file);
      await api.upload('/documents/upload', fd);
      showToast('Document uploaded securely', 'success');
      setFile(null);
      loadDocs();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const reviewDoc = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    const notes =
      decision === 'REJECTED'
        ? window.prompt('Enter rejection reason for student:') || 'Invalid document'
        : undefined;
    try {
      await api.post(`/documents/${id}/review`, { decision, reviewNotes: notes });
      showToast(`Document ${decision.toLowerCase()}`, 'success');
      loadDocs();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Review failed', 'error');
    }
  };

  const deleteDoc = async (id: string) => {
    try {
      await api.delete(`/documents/${id}`);
      showToast('Document removed', 'info');
      loadDocs();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Delete failed', 'error');
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
          Document Management Center
        </h2>
        <p className="text-sm text-slate-500">
          {isReviewer
            ? 'Review, verify, approve, or reject student admission and academic documents.'
            : 'Upload required identification, passport photo, academic certificates, and transcripts (PDF, JPG, PNG, WEBP up to 5 MB).'}
        </p>
      </div>

      {!isReviewer && (
        <form
          onSubmit={handleUpload}
          className="card flex flex-wrap items-end gap-4 p-5"
        >
          <div className="min-w-[200px] flex-1">
            <label className="label">Document Type</label>
            <select
              className="input"
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
            >
              <option value="PASSPORT_PHOTO">Passport Photograph</option>
              <option value="NATIONAL_ID">National ID / Passport</option>
              <option value="ACADEMIC_CERTIFICATE">Academic Certificate</option>
              <option value="TRANSCRIPT">Academic Transcript</option>
              <option value="OTHER">Other Supporting Document</option>
            </select>
          </div>
          <div className="min-w-[240px] flex-1">
            <label className="label">Select File (PDF / Image)</label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="input py-1.5 text-xs"
            />
          </div>
          <button type="submit" disabled={uploading} className="btn-primary">
            <Upload className="h-4 w-4" />
            {uploading ? 'Uploading...' : 'Upload Document'}
          </button>
        </form>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Document</th>
                {isReviewer && <th className="px-4 py-3">Owner / Student</th>}
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {docs.map((d) => (
                <tr key={d._id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 font-medium">
                      <FileText className="h-4 w-4 text-indigo-500" />
                      {d.originalName}
                    </div>
                    {d.reviewNotes && (
                      <div className="text-xs text-rose-600">{d.reviewNotes}</div>
                    )}
                  </td>
                  {isReviewer && (
                    <td className="px-4 py-3 text-xs">
                      {d.studentId ? (
                        <div>
                          <div className="font-mono font-bold text-indigo-600">
                            {d.studentId.registrationNumber}
                          </div>
                          <div>{d.studentId.fullName}</div>
                        </div>
                      ) : typeof d.userId === 'object' ? (
                        <div>
                          {d.userId.firstName} {d.userId.lastName}
                        </div>
                      ) : (
                        'Applicant'
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3 text-xs">
                    {d.documentType.replace(/_/g, ' ')}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {(d.sizeBytes / 1024).toFixed(1)} KB
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={d.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <button
                        onClick={() =>
                          api.downloadFile(`/documents/${d._id}/file`, d.originalName)
                        }
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <Download className="h-3.5 w-3.5" /> View
                      </button>
                      {isReviewer && d.status === 'PENDING' && (
                        <>
                          <button
                            onClick={() => reviewDoc(d._id, 'APPROVED')}
                            className="btn-success px-2.5 py-1.5 text-xs"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => reviewDoc(d._id, 'REJECTED')}
                            className="btn-danger px-2.5 py-1.5 text-xs"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {!isReviewer && d.status !== 'APPROVED' && (
                        <button
                          onClick={() => deleteDoc(d._id)}
                          className="btn-danger px-2.5 py-1.5 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {docs.length === 0 && (
                <tr>
                  <td
                    colSpan={isReviewer ? 6 : 5}
                    className="py-8 text-center text-slate-500"
                  >
                    No uploaded documents yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
