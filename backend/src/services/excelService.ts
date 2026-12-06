import ExcelJS from 'exceljs';

export async function generateRegistrationsWorkbook(
  rows: Array<{
    registrationNumber: string;
    fullName: string;
    email: string;
    gender: string;
    faculty: string;
    department: string;
    programme: string;
    yearOfStudy: number;
    academicStatus: string;
    semesterStatus?: string;
    totalCredits?: number;
  }>
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SSRMS';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Student Registrations');
  sheet.columns = [
    { header: 'Reg Number', key: 'registrationNumber', width: 18 },
    { header: 'Full Name', key: 'fullName', width: 26 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Gender', key: 'gender', width: 10 },
    { header: 'Faculty', key: 'faculty', width: 24 },
    { header: 'Department', key: 'department', width: 24 },
    { header: 'Programme', key: 'programme', width: 28 },
    { header: 'Year', key: 'yearOfStudy', width: 8 },
    { header: 'Academic Status', key: 'academicStatus', width: 16 },
    { header: 'Semester Reg', key: 'semesterStatus', width: 18 },
    { header: 'Credits', key: 'totalCredits', width: 10 }
  ];

  sheet.getRow(1).font = { bold: true };
  rows.forEach((row) => sheet.addRow(row));

  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function generateOutstandingFeesWorkbook(
  rows: Array<{
    registrationNumber: string;
    fullName: string;
    programme: string;
    totalBilled: number;
    verifiedPaid: number;
    pendingAmount: number;
    outstandingBalance: number;
    currency: string;
  }>
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet('Outstanding Balances');
  sheet.columns = [
    { header: 'Reg Number', key: 'registrationNumber', width: 18 },
    { header: 'Student Name', key: 'fullName', width: 26 },
    { header: 'Programme', key: 'programme', width: 28 },
    { header: 'Currency', key: 'currency', width: 10 },
    { header: 'Total Billed', key: 'totalBilled', width: 14 },
    { header: 'Verified Paid', key: 'verifiedPaid', width: 14 },
    { header: 'Pending Verification', key: 'pendingAmount', width: 18 },
    { header: 'Outstanding Balance', key: 'outstandingBalance', width: 18 }
  ];
  sheet.getRow(1).font = { bold: true };
  rows.forEach((row) => sheet.addRow(row));
  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function generateClassListWorkbook(
  courseCode: string,
  rows: Array<{
    registrationNumber: string;
    fullName: string;
    email: string;
    programme: string;
    yearOfStudy: number;
    status: string;
  }>
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet(courseCode.slice(0, 30));
  sheet.columns = [
    { header: 'Reg Number', key: 'registrationNumber', width: 18 },
    { header: 'Full Name', key: 'fullName', width: 26 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Programme', key: 'programme', width: 28 },
    { header: 'Year', key: 'yearOfStudy', width: 10 },
    { header: 'Status', key: 'status', width: 14 }
  ];
  sheet.getRow(1).font = { bold: true };
  rows.forEach((row) => sheet.addRow(row));
  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
