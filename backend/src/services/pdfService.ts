import PDFDocument from 'pdfkit';
import { getSystemConfig } from './settingService';

function buildPdfBuffer(
  draw: (doc: PDFKit.PDFDocument) => void
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    draw(doc);
    doc.end();
  });
}

function drawHeader(
  doc: PDFKit.PDFDocument,
  institutionName: string,
  institutionAddress: string,
  institutionEmail: string,
  title: string
): void {
  doc
    .rect(48, 42, doc.page.width - 96, 68)
    .fill('#0f172a');

  doc
    .fillColor('#ffffff')
    .fontSize(16)
    .font('Helvetica-Bold')
    .text(institutionName, 64, 54, { width: doc.page.width - 128 });

  doc
    .fontSize(9)
    .font('Helvetica')
    .fillColor('#cbd5e1')
    .text(`${institutionAddress}  |  ${institutionEmail}`, 64, 76);

  doc
    .fillColor('#38bdf8')
    .fontSize(11)
    .font('Helvetica-Bold')
    .text(title.toUpperCase(), 64, 92);

  doc.fillColor('#0f172a').moveDown(2.5);
  doc.y = 128;
}

export async function generateRegistrationConfirmationPdf(data: {
  confirmationNumber: string;
  registrationNumber: string;
  studentName: string;
  email: string;
  programmeName: string;
  programmeCode: string;
  facultyName: string;
  departmentName: string;
  yearOfStudy: number;
  academicYear: string;
  semesterName: string;
  status: string;
  feeCleared: boolean;
  submittedAt: Date;
  approvedAt?: Date;
  courses: Array<{ code: string; title: string; creditUnits: number }>;
}): Promise<Buffer> {
  const cfg = await getSystemConfig();
  return buildPdfBuffer((doc) => {
    drawHeader(
      doc,
      cfg.institutionName,
      cfg.institutionAddress,
      cfg.institutionEmail,
      'Official Semester Registration Confirmation'
    );

    doc.fontSize(10).font('Helvetica-Bold').text('STUDENT & ACADEMIC DETAILS');
    doc.moveTo(48, doc.y + 3).lineTo(doc.page.width - 48, doc.y + 3).stroke('#cbd5e1');
    doc.moveDown(0.7);

    const rows: Array<[string, string]> = [
      ['Confirmation No:', data.confirmationNumber || 'PENDING'],
      ['Registration No:', data.registrationNumber],
      ['Student Name:', data.studentName],
      ['Email:', data.email],
      ['Faculty:', data.facultyName],
      ['Department:', data.departmentName],
      ['Programme:', `${data.programmeCode} - ${data.programmeName}`],
      ['Year of Study:', `Year ${data.yearOfStudy}`],
      ['Academic Session:', `${data.academicYear} (${data.semesterName})`],
      ['Registration Status:', data.status],
      ['Fee Clearance:', data.feeCleared ? 'CLEARED' : 'PENDING CLEARANCE'],
      ['Submitted On:', new Date(data.submittedAt).toLocaleString()]
    ];

    for (const [label, value] of rows) {
      const y = doc.y;
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#334155').text(label, 52, y, { width: 150 });
      doc.font('Helvetica').fontSize(9.5).fillColor('#0f172a').text(value, 205, y);
      doc.moveDown(0.45);
    }

    doc.moveDown(0.8);
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text('REGISTERED COURSE UNITS');
    doc.moveTo(48, doc.y + 3).lineTo(doc.page.width - 48, doc.y + 3).stroke('#cbd5e1');
    doc.moveDown(0.7);

    const tableTop = doc.y;
    doc.rect(48, tableTop, doc.page.width - 96, 20).fill('#f1f5f9');
    doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(9);
    doc.text('#', 54, tableTop + 6, { width: 25 });
    doc.text('Course Code', 82, tableTop + 6, { width: 95 });
    doc.text('Course Title', 182, tableTop + 6, { width: 270 });
    doc.text('Credits', 465, tableTop + 6, { width: 60, align: 'right' });

    doc.y = tableTop + 26;
    let totalCredits = 0;
    data.courses.forEach((c, idx) => {
      totalCredits += c.creditUnits;
      const y = doc.y;
      doc.font('Helvetica').fontSize(9.5).fillColor('#1e293b');
      doc.text(String(idx + 1), 54, y, { width: 25 });
      doc.font('Helvetica-Bold').text(c.code, 82, y, { width: 95 });
      doc.font('Helvetica').text(c.title, 182, y, { width: 270 });
      doc.text(String(c.creditUnits), 465, y, { width: 60, align: 'right' });
      doc.moveDown(0.6);
    });

    doc.moveTo(48, doc.y + 2).lineTo(doc.page.width - 48, doc.y + 2).stroke('#94a3b8');
    doc.moveDown(0.5);
    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(`Total Credit Units Registered: ${totalCredits}`, 48, doc.y, {
        width: doc.page.width - 96,
        align: 'right'
      });

    doc.moveDown(2);
    doc
      .font('Helvetica-Oblique')
      .fontSize(8.5)
      .fillColor('#64748b')
      .text(
        `Generated electronically by ${cfg.institutionName} Smart Student Registration Management System on ${new Date().toISOString()}.`,
        48
      );
  });
}

export async function generateFinancialStatementPdf(data: {
  registrationNumber: string;
  studentName: string;
  programmeName: string;
  academicYear: string;
  semesterName: string;
  currency: string;
  breakdown: {
    tuitionFee: number;
    registrationFee: number;
    technologyFee: number;
    libraryFee: number;
    examFee: number;
    otherFees: number;
  };
  totalBilled: number;
  verifiedPaid: number;
  pendingAmount: number;
  outstandingBalance: number;
  payments: Array<{
    receiptNumber: string;
    paymentDate: Date;
    paymentMethod: string;
    referenceNumber: string;
    amount: number;
    status: string;
  }>;
}): Promise<Buffer> {
  const cfg = await getSystemConfig();
  return buildPdfBuffer((doc) => {
    drawHeader(
      doc,
      cfg.institutionName,
      cfg.institutionAddress,
      cfg.institutionEmail,
      'Student Financial Statement'
    );

    const fmt = (n: number) => `${data.currency} ${n.toFixed(2)}`;

    doc.fontSize(10).font('Helvetica-Bold').text('ACCOUNT SUMMARY');
    doc.moveDown(0.4);
    const meta: Array<[string, string]> = [
      ['Student Name:', data.studentName],
      ['Registration No:', data.registrationNumber],
      ['Programme:', data.programmeName],
      ['Session:', `${data.academicYear} - ${data.semesterName}`],
      ['Total Billed:', fmt(data.totalBilled)],
      ['Verified Paid:', fmt(data.verifiedPaid)],
      ['Pending Verification:', fmt(data.pendingAmount)],
      ['Outstanding Balance:', fmt(data.outstandingBalance)]
    ];
    for (const [k, v] of meta) {
      const y = doc.y;
      doc.font('Helvetica-Bold').fontSize(9.5).text(k, 52, y, { width: 150 });
      doc.font('Helvetica').fontSize(9.5).text(v, 205, y);
      doc.moveDown(0.45);
    }

    doc.moveDown(0.8);
    doc.fontSize(10).font('Helvetica-Bold').text('SEMESTER FEE BREAKDOWN');
    doc.moveDown(0.4);
    const items: Array<[string, number]> = [
      ['Tuition Fee', data.breakdown.tuitionFee],
      ['Registration Fee', data.breakdown.registrationFee],
      ['Technology Fee', data.breakdown.technologyFee],
      ['Library Fee', data.breakdown.libraryFee],
      ['Examination Fee', data.breakdown.examFee],
      ['Other Charges', data.breakdown.otherFees]
    ];
    for (const [label, amt] of items) {
      const y = doc.y;
      doc.font('Helvetica').fontSize(9.5).text(label, 52, y, { width: 250 });
      doc.text(fmt(amt), 320, y, { width: 180, align: 'right' });
      doc.moveDown(0.4);
    }

    doc.moveDown(0.8);
    doc.fontSize(10).font('Helvetica-Bold').text('PAYMENT TRANSACTIONS');
    doc.moveDown(0.5);
    data.payments.forEach((p) => {
      const y = doc.y;
      doc.font('Helvetica').fontSize(8.8);
      doc.text(p.receiptNumber, 50, y, { width: 95 });
      doc.text(new Date(p.paymentDate).toLocaleDateString(), 150, y, { width: 70 });
      doc.text(p.paymentMethod, 225, y, { width: 105 });
      doc.text(p.status, 335, y, { width: 75 });
      doc.text(fmt(p.amount), 415, y, { width: 110, align: 'right' });
      doc.moveDown(0.55);
    });
  });
}

export async function generateRegistrationReportPdf(data: {
  title: string;
  generatedBy: string;
  summary: Record<string, string | number>;
  rows: Array<{
    registrationNumber: string;
    fullName: string;
    programme: string;
    faculty: string;
    yearOfStudy: number;
    status: string;
    credits?: number;
  }>;
}): Promise<Buffer> {
  const cfg = await getSystemConfig();
  return buildPdfBuffer((doc) => {
    drawHeader(
      doc,
      cfg.institutionName,
      cfg.institutionAddress,
      cfg.institutionEmail,
      data.title
    );

    doc.fontSize(9.5).font('Helvetica').text(`Generated by: ${data.generatedBy}  |  Date: ${new Date().toLocaleString()}`);
    doc.moveDown(0.8);

    doc.font('Helvetica-Bold').fontSize(10).text('SUMMARY METRICS');
    doc.moveDown(0.4);
    for (const [k, v] of Object.entries(data.summary)) {
      doc.font('Helvetica').fontSize(9.5).text(`• ${k}: ${v}`);
    }

    doc.moveDown(1);
    doc.font('Helvetica-Bold').fontSize(10).text('RECORDS');
    doc.moveDown(0.4);

    data.rows.slice(0, 100).forEach((row, idx) => {
      if (doc.y > doc.page.height - 70) doc.addPage();
      const y = doc.y;
      doc.font('Helvetica').fontSize(8.5);
      doc.text(`${idx + 1}. ${row.registrationNumber}`, 48, y, { width: 95 });
      doc.text(row.fullName, 148, y, { width: 125 });
      doc.text(row.programme, 278, y, { width: 135 });
      doc.text(`Yr ${row.yearOfStudy}`, 418, y, { width: 35 });
      doc.text(row.status, 458, y, { width: 90 });
      doc.moveDown(0.55);
    });
  });
}

export async function generateClassListPdf(data: {
  courseCode: string;
  courseTitle: string;
  creditUnits: number;
  academicYear: string;
  semesterName: string;
  lecturerName: string;
  students: Array<{
    registrationNumber: string;
    fullName: string;
    email: string;
    programme: string;
    yearOfStudy: number;
  }>;
}): Promise<Buffer> {
  const cfg = await getSystemConfig();
  return buildPdfBuffer((doc) => {
    drawHeader(
      doc,
      cfg.institutionName,
      cfg.institutionAddress,
      cfg.institutionEmail,
      `Official Class List — ${data.courseCode}`
    );

    doc.font('Helvetica-Bold').fontSize(10).text(`${data.courseCode}: ${data.courseTitle} (${data.creditUnits} Credit Units)`);
    doc.font('Helvetica').fontSize(9.5).text(`Session: ${data.academicYear} - ${data.semesterName}   |   Lecturer: ${data.lecturerName}`);
    doc.font('Helvetica').fontSize(9.5).text(`Total Approved Enrolled Students: ${data.students.length}`);
    doc.moveDown(1);

    data.students.forEach((s, idx) => {
      if (doc.y > doc.page.height - 70) doc.addPage();
      const y = doc.y;
      doc.font('Helvetica').fontSize(9);
      doc.text(String(idx + 1), 48, y, { width: 25 });
      doc.font('Helvetica-Bold').text(s.registrationNumber, 76, y, { width: 95 });
      doc.font('Helvetica').text(s.fullName, 176, y, { width: 140 });
      doc.text(s.programme, 320, y, { width: 130 });
      doc.text(`Yr ${s.yearOfStudy}`, 455, y, { width: 40 });
      doc.moveDown(0.55);
    });
  });
}
