import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Download, Users, CalendarClock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import {
  AcademicYear,
  Course,
  Department,
  Faculty,
  Programme,
  Semester
} from '../types';
import { LoadingSpinner, Modal, StatusBadge } from '../components/ui/Common';

type Tab = 'faculties' | 'departments' | 'programmes' | 'courses' | 'semesters';

export const AcademicsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isLecturer = user?.roleName === 'LECTURER';

  const [tab, setTab] = useState<Tab>('courses');
  const [loading, setLoading] = useState(true);

  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [lecturers, setLecturers] = useState<
    Array<{ _id: string; firstName: string; lastName: string; email: string }>
  >([]);

  const [classListModal, setClassListModal] = useState<{
    course: Course;
    students: any[];
  } | null>(null);

  // Quick create states
  const [facultyForm, setFacultyForm] = useState({ code: '', name: '', deanName: '' });
  const [deptForm, setDeptForm] = useState({ code: '', name: '', facultyId: '', headName: '' });
  const [progForm, setProgForm] = useState({
    code: '',
    name: '',
    level: 'UNDERGRADUATE',
    durationYears: 4,
    facultyId: '',
    departmentId: '',
    requiredCreditUnits: 120
  });
  const [courseForm, setCourseForm] = useState({
    code: '',
    title: '',
    creditUnits: 3,
    departmentId: '',
    programmeId: '',
    studyYear: 1,
    semesterNumber: 1,
    capacity: 60,
    lecturerId: ''
  });
  const [semForm, setSemForm] = useState({
    academicYearId: '',
    name: '',
    semesterNumber: 1,
    startDate: '',
    endDate: '',
    registrationDeadline: '',
    registrationOpen: true,
    isCurrent: false
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      if (isLecturer) {
        const assigned = await api.get<Course[]>('/academic/lecturer/courses');
        setCourses(assigned);
      } else {
        const [facs, depts, progs, crs, yrs, sems, lecs] = await Promise.all([
          api.get<Faculty[]>('/academic/faculties'),
          api.get<Department[]>('/academic/departments'),
          api.get<Programme[]>('/academic/programmes'),
          api.get<Course[]>('/academic/courses'),
          api.get<AcademicYear[]>('/academic/academic-years'),
          api.get<Semester[]>('/academic/semesters'),
          api.get<Array<{ _id: string; firstName: string; lastName: string; email: string }>>(
            '/academic/lecturers'
          )
        ]);
        setFaculties(facs);
        setDepartments(depts);
        setProgrammes(progs);
        setCourses(crs);
        setYears(yrs);
        setSemesters(sems);
        setLecturers(lecs);
        setDeptForm((p) => ({ ...p, facultyId: p.facultyId || facs[0]?._id || '' }));
        setProgForm((p) => ({
          ...p,
          facultyId: p.facultyId || facs[0]?._id || '',
          departmentId: p.departmentId || depts[0]?._id || ''
        }));
        setCourseForm((p) => ({
          ...p,
          departmentId: p.departmentId || depts[0]?._id || '',
          programmeId: p.programmeId || progs[0]?._id || ''
        }));
        setSemForm((p) => ({
          ...p,
          academicYearId: p.academicYearId || yrs[0]?._id || ''
        }));
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load', 'error');
    } finally {
      setLoading(false);
    }
  }, [isLecturer, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const viewClassList = async (courseId: string) => {
    try {
      const res = await api.get<{ course: Course; students: any[] }>(
        `/academic/lecturer/courses/${courseId}/classlist`
      );
      setClassListModal(res);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed', 'error');
    }
  };

  const toggleSemesterOpen = async (s: Semester) => {
    try {
      await api.patch(`/academic/semesters/${s._id}`, {
        registrationOpen: !s.registrationOpen
      });
      showToast('Semester registration status updated', 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed', 'error');
    }
  };

  const setCurrentSemester = async (s: Semester) => {
    try {
      await api.patch(`/academic/semesters/${s._id}`, { isCurrent: true });
      showToast(`${s.name} set as current semester`, 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed', 'error');
    }
  };

  if (loading) return <LoadingSpinner />;

  if (isLecturer) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Assigned Courses & Class Lists
          </h2>
          <p className="text-sm text-slate-500">
            Inspect approved student rosters and export official class lists in PDF or Excel.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {courses.map((c) => (
            <div key={c._id} className="card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {c.code}
                  </span>
                  <h3 className="mt-1 text-base font-bold">{c.title}</h3>
                  <p className="text-xs text-slate-500">
                    Year {c.studyYear} • Semester {c.semesterNumber} • {c.creditUnits} Credits
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  {c.currentEnrollmentCount || 0} / {c.capacity}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={() => viewClassList(c._id)}
                  className="btn-primary text-xs"
                >
                  <Users className="h-3.5 w-3.5" /> View Class List
                </button>
                <button
                  onClick={() =>
                    api.downloadFile(
                      `/reports/classlist/${c._id}/pdf`,
                      `ClassList-${c.code}.pdf`
                    )
                  }
                  className="btn-secondary text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
                <button
                  onClick={() =>
                    api.downloadFile(
                      `/reports/classlist/${c._id}/excel`,
                      `ClassList-${c.code}.xlsx`
                    )
                  }
                  className="btn-secondary text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Excel
                </button>
              </div>
            </div>
          ))}
        </div>

        <Modal
          open={Boolean(classListModal)}
          onClose={() => setClassListModal(null)}
          title={`Approved Class List — ${classListModal?.course.code || ''}`}
        >
          {classListModal && (
            <div className="space-y-3">
              <p className="text-sm font-medium">
                {classListModal.course.title} ({classListModal.students.length} approved students)
              </p>
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase dark:bg-slate-800">
                  <tr>
                    <th className="px-3 py-2">Reg No.</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Programme</th>
                    <th className="px-3 py-2">Year</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {classListModal.students.map((st) => (
                    <tr key={st._id}>
                      <td className="px-3 py-2 font-mono text-xs font-bold">
                        {st.registrationNumber}
                      </td>
                      <td className="px-3 py-2">{st.fullName}</td>
                      <td className="px-3 py-2">{st.programmeId?.name}</td>
                      <td className="px-3 py-2">Year {st.yearOfStudy}</td>
                    </tr>
                  ))}
                  {classListModal.students.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500">
                        No approved enrollments yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
          Academic Structure & Semester Management
        </h2>
        <p className="text-sm text-slate-500">
          Configure faculties, departments, programmes, course prerequisites, capacities, and registration deadlines.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {(
          [
            ['courses', 'Courses'],
            ['programmes', 'Programmes'],
            ['departments', 'Departments'],
            ['faculties', 'Faculties'],
            ['semesters', 'Academic Years & Semesters']
          ] as Array<[Tab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === key
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'faculties' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/academic/faculties', facultyForm);
                showToast('Faculty created', 'success');
                setFacultyForm({ code: '', name: '', deanName: '' });
                loadAll();
              } catch (err) {
                showToast(err instanceof ApiError ? err.message : 'Error', 'error');
              }
            }}
            className="card space-y-3 p-5"
          >
            <h3 className="font-bold">Add Faculty</h3>
            <div>
              <label className="label">Code</label>
              <input
                required
                className="input"
                placeholder="FENG"
                value={facultyForm.code}
                onChange={(e) => setFacultyForm({ ...facultyForm, code: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Faculty Name</label>
              <input
                required
                className="input"
                value={facultyForm.name}
                onChange={(e) => setFacultyForm({ ...facultyForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Dean Name</label>
              <input
                className="input"
                value={facultyForm.deanName}
                onChange={(e) =>
                  setFacultyForm({ ...facultyForm, deanName: e.target.value })
                }
              />
            </div>
            <button className="btn-primary w-full">
              <Plus className="h-4 w-4" /> Create Faculty
            </button>
          </form>

          <div className="card overflow-hidden lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Dean</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {faculties.map((f) => (
                  <tr key={f._id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold">{f.code}</td>
                    <td className="px-4 py-3 font-medium">{f.name}</td>
                    <td className="px-4 py-3 text-slate-500">{f.deanName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'departments' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/academic/departments', deptForm);
                showToast('Department created', 'success');
                setDeptForm({ ...deptForm, code: '', name: '', headName: '' });
                loadAll();
              } catch (err) {
                showToast(err instanceof ApiError ? err.message : 'Error', 'error');
              }
            }}
            className="card space-y-3 p-5"
          >
            <h3 className="font-bold">Add Department</h3>
            <div>
              <label className="label">Faculty</label>
              <select
                className="input"
                value={deptForm.facultyId}
                onChange={(e) => setDeptForm({ ...deptForm, facultyId: e.target.value })}
              >
                {faculties.map((f) => (
                  <option key={f._id} value={f._id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Code</label>
              <input
                required
                className="input"
                value={deptForm.code}
                onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Department Name</label>
              <input
                required
                className="input"
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Head of Department</label>
              <input
                className="input"
                value={deptForm.headName}
                onChange={(e) => setDeptForm({ ...deptForm, headName: e.target.value })}
              />
            </div>
            <button className="btn-primary w-full">
              <Plus className="h-4 w-4" /> Create Department
            </button>
          </form>

          <div className="card overflow-hidden lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Faculty</th>
                  <th className="px-4 py-3">HOD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {departments.map((d) => (
                  <tr key={d._id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold">{d.code}</td>
                    <td className="px-4 py-3 font-medium">{d.name}</td>
                    <td className="px-4 py-3 text-xs">
                      {typeof d.facultyId === 'object' ? d.facultyId.name : ''}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{d.headName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'programmes' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/academic/programmes', {
                  ...progForm,
                  durationYears: Number(progForm.durationYears),
                  requiredCreditUnits: Number(progForm.requiredCreditUnits)
                });
                showToast('Programme created', 'success');
                setProgForm({ ...progForm, code: '', name: '' });
                loadAll();
              } catch (err) {
                showToast(err instanceof ApiError ? err.message : 'Error', 'error');
              }
            }}
            className="card space-y-3 p-5"
          >
            <h3 className="font-bold">Add Academic Programme</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Code</label>
                <input
                  required
                  className="input"
                  value={progForm.code}
                  onChange={(e) => setProgForm({ ...progForm, code: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Level</label>
                <select
                  className="input"
                  value={progForm.level}
                  onChange={(e) => setProgForm({ ...progForm, level: e.target.value })}
                >
                  <option value="CERTIFICATE">Certificate</option>
                  <option value="DIPLOMA">Diploma</option>
                  <option value="UNDERGRADUATE">Undergraduate</option>
                  <option value="POSTGRADUATE">Postgraduate</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">Programme Title</label>
              <input
                required
                className="input"
                value={progForm.name}
                onChange={(e) => setProgForm({ ...progForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Faculty</label>
              <select
                className="input"
                value={progForm.facultyId}
                onChange={(e) => setProgForm({ ...progForm, facultyId: e.target.value })}
              >
                {faculties.map((f) => (
                  <option key={f._id} value={f._id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Department</label>
              <select
                className="input"
                value={progForm.departmentId}
                onChange={(e) =>
                  setProgForm({ ...progForm, departmentId: e.target.value })
                }
              >
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Duration (Years)</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  className="input"
                  value={progForm.durationYears}
                  onChange={(e) =>
                    setProgForm({ ...progForm, durationYears: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="label">Required Credits</label>
                <input
                  type="number"
                  min={10}
                  className="input"
                  value={progForm.requiredCreditUnits}
                  onChange={(e) =>
                    setProgForm({
                      ...progForm,
                      requiredCreditUnits: Number(e.target.value)
                    })
                  }
                />
              </div>
            </div>
            <button className="btn-primary w-full">
              <Plus className="h-4 w-4" /> Create Programme
            </button>
          </form>

          <div className="card overflow-hidden lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Programme</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Credits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {programmes.map((p) => (
                  <tr key={p._id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold">{p.code}</td>
                    <td className="px-4 py-3 font-medium">{p.name}</td>
                    <td className="px-4 py-3 text-xs">{p.level}</td>
                    <td className="px-4 py-3">{p.durationYears} yrs</td>
                    <td className="px-4 py-3">{p.requiredCreditUnits}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'courses' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/academic/courses', {
                  ...courseForm,
                  creditUnits: Number(courseForm.creditUnits),
                  studyYear: Number(courseForm.studyYear),
                  semesterNumber: Number(courseForm.semesterNumber) as 1 | 2,
                  capacity: Number(courseForm.capacity),
                  lecturerId: courseForm.lecturerId || null
                });
                showToast('Course unit created', 'success');
                setCourseForm({ ...courseForm, code: '', title: '' });
                loadAll();
              } catch (err) {
                showToast(err instanceof ApiError ? err.message : 'Error', 'error');
              }
            }}
            className="card space-y-3 p-5"
          >
            <h3 className="font-bold">Add Course Unit</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Course Code</label>
                <input
                  required
                  className="input"
                  placeholder="CSC301"
                  value={courseForm.code}
                  onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Credit Units</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  className="input"
                  value={courseForm.creditUnits}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, creditUnits: Number(e.target.value) })
                  }
                />
              </div>
            </div>
            <div>
              <label className="label">Course Title</label>
              <input
                required
                className="input"
                value={courseForm.title}
                onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Department</label>
              <select
                className="input"
                value={courseForm.departmentId}
                onChange={(e) =>
                  setCourseForm({ ...courseForm, departmentId: e.target.value })
                }
              >
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Programme</label>
              <select
                className="input"
                value={courseForm.programmeId}
                onChange={(e) =>
                  setCourseForm({ ...courseForm, programmeId: e.target.value })
                }
              >
                {programmes.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="label">Year</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  className="input"
                  value={courseForm.studyYear}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, studyYear: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="label">Sem</label>
                <select
                  className="input"
                  value={courseForm.semesterNumber}
                  onChange={(e) =>
                    setCourseForm({
                      ...courseForm,
                      semesterNumber: Number(e.target.value)
                    })
                  }
                >
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                </select>
              </div>
              <div>
                <label className="label">Capacity</label>
                <input
                  type="number"
                  min={1}
                  className="input"
                  value={courseForm.capacity}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, capacity: Number(e.target.value) })
                  }
                />
              </div>
            </div>
            <div>
              <label className="label">Assigned Lecturer</label>
              <select
                className="input"
                value={courseForm.lecturerId}
                onChange={(e) =>
                  setCourseForm({ ...courseForm, lecturerId: e.target.value })
                }
              >
                <option value="">Unassigned</option>
                {lecturers.map((l) => (
                  <option key={l._id} value={l._id}>
                    {l.firstName} {l.lastName}
                  </option>
                ))}
              </select>
            </div>
            <button className="btn-primary w-full">
              <Plus className="h-4 w-4" /> Create Course
            </button>
          </form>

          <div className="card overflow-hidden lg:col-span-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase dark:bg-slate-800">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Credits</th>
                    <th className="px-4 py-3">Prerequisites</th>
                    <th className="px-4 py-3">Capacity</th>
                    <th className="px-4 py-3">Lecturer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {courses.map((c) => (
                    <tr key={c._id}>
                      <td className="px-4 py-3 font-mono text-xs font-bold">
                        {c.code}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        <div>{c.title}</div>
                        <div className="text-xs text-slate-500">
                          Yr {c.studyYear} • Sem {c.semesterNumber}
                        </div>
                      </td>
                      <td className="px-4 py-3">{c.creditUnits}</td>
                      <td className="px-4 py-3 text-xs">
                        {c.prerequisiteIds?.length > 0
                          ? c.prerequisiteIds.map((p) => p.code).join(', ')
                          : 'None'}
                      </td>
                      <td className="px-4 py-3">{c.capacity}</td>
                      <td className="px-4 py-3 text-xs">
                        {c.lecturerId
                          ? `${c.lecturerId.firstName} ${c.lecturerId.lastName}`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'semesters' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/academic/semesters', {
                  ...semForm,
                  semesterNumber: Number(semForm.semesterNumber) as 1 | 2
                });
                showToast('Semester created', 'success');
                loadAll();
              } catch (err) {
                showToast(err instanceof ApiError ? err.message : 'Error', 'error');
              }
            }}
            className="card space-y-3 p-5"
          >
            <h3 className="flex items-center gap-2 font-bold">
              <CalendarClock className="h-4 w-4 text-indigo-600" /> Configure Semester
            </h3>
            <div>
              <label className="label">Academic Year</label>
              <select
                className="input"
                value={semForm.academicYearId}
                onChange={(e) =>
                  setSemForm({ ...semForm, academicYearId: e.target.value })
                }
              >
                {years.map((y) => (
                  <option key={y._id} value={y._id}>
                    {y.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Semester Name</label>
                <input
                  required
                  className="input"
                  placeholder="Semester 1"
                  value={semForm.name}
                  onChange={(e) => setSemForm({ ...semForm, name: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Number</label>
                <select
                  className="input"
                  value={semForm.semesterNumber}
                  onChange={(e) =>
                    setSemForm({ ...semForm, semesterNumber: Number(e.target.value) })
                  }
                >
                  <option value={1}>Semester 1</option>
                  <option value={2}>Semester 2</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Start Date</label>
                <input
                  type="date"
                  required
                  className="input"
                  value={semForm.startDate}
                  onChange={(e) =>
                    setSemForm({ ...semForm, startDate: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label">End Date</label>
                <input
                  type="date"
                  required
                  className="input"
                  value={semForm.endDate}
                  onChange={(e) =>
                    setSemForm({ ...semForm, endDate: e.target.value })
                  }
                />
              </div>
            </div>
            <div>
              <label className="label">Registration Deadline</label>
              <input
                type="date"
                required
                className="input"
                value={semForm.registrationDeadline}
                onChange={(e) =>
                  setSemForm({ ...semForm, registrationDeadline: e.target.value })
                }
              />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={semForm.registrationOpen}
                onChange={(e) =>
                  setSemForm({ ...semForm, registrationOpen: e.target.checked })
                }
              />
              Open for student registration immediately
            </label>
            <button className="btn-primary w-full">Save Semester</button>
          </form>

          <div className="card overflow-hidden lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3">Semester</th>
                  <th className="px-4 py-3">Reg Deadline</th>
                  <th className="px-4 py-3">Current</th>
                  <th className="px-4 py-3">Reg Status</th>
                  <th className="px-4 py-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {semesters.map((s) => (
                  <tr key={s._id}>
                    <td className="px-4 py-3 font-medium">
                      <div>{s.name}</div>
                      <div className="text-xs text-slate-500">
                        {typeof s.academicYearId === 'object' ? s.academicYearId.label : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {new Date(s.registrationDeadline).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      {s.isCurrent ? (
                        <StatusBadge status="ACTIVE" />
                      ) : (
                        <button
                          onClick={() => setCurrentSemester(s)}
                          className="text-xs text-indigo-600 hover:underline"
                        >
                          Set Current
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.registrationOpen ? 'ACTIVE' : 'CLOSED'} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => toggleSemesterOpen(s)}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        {s.registrationOpen ? 'Close Reg' : 'Open Reg'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
