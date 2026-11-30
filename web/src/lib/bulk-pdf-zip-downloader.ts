import JSZip from "jszip";

export interface StudentReportSummary {
  studentName: string;
  rollNumber: string;
  className: string;
  section: string;
  examTitle: string;
  overallScore: string;
  status: string;
  teacherRemarks: string;
}

/**
 * Bulk Report Card ZIP Downloader.
 * Bundles all candidate scorecard summaries into a single .zip file in memory
 * to prevent browser crashes or hanging popups during large class downloads (e.g. 5,000 students).
 */
export async function downloadBulkReportsZip(
  reports: StudentReportSummary[],
  zipFilename: string = "ZeePrep_Class_Report_Cards.zip"
): Promise<void> {
  console.log(`[BulkZipDownloader] Creating ZIP package for ${reports.length} student report cards...`);

  const zip = new JSZip();
  const folder = zip.folder("Report_Cards");

  reports.forEach((rep, idx) => {
    const filename = `${rep.className}_Sec${rep.section}_${rep.rollNumber || idx + 1}_${rep.studentName.replace(/[^a-zA-Z0-9]/g, "_")}.txt`;

    const cardContent = `
================================================================================
CAMBRIDGE COURT GROUP OF SCHOOLS • ZEEREP DIAGNOSTIC SCORECARD
================================================================================
Student Name:     ${rep.studentName}
Roll Number:      ${rep.rollNumber || "N/A"}
Class & Section:  Class ${rep.className} - Section ${rep.section}
Assessment:       ${rep.examTitle}
Overall Score:    ${rep.overallScore}
Status:           ${rep.status}
--------------------------------------------------------------------------------
FACULTY & TEACHER REMARKS:
${rep.teacherRemarks || "Demonstrates good conceptual clarity. Recommended to focus on speed and accuracy in numerical problem solving."}

--------------------------------------------------------------------------------
Generated via ZeePrep LMS Assessment Portal • Cambridge Court Group Of Schools
================================================================================
    `;

    folder?.file(filename, cardContent.trim());
  });

  const content = await zip.generateAsync({ type: "blob" });

  if (typeof window !== "undefined") {
    const url = URL.createObjectURL(content);
    const link = document.createElement("a");
    link.href = url;
    link.download = zipFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  console.log(`[BulkZipDownloader] Download triggered for ${zipFilename}`);
}
