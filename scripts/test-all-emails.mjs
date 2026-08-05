import { initializeApp } from "firebase/app";
import { getFirestore, collection, addDoc, serverTimestamp } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCe8dpGyUuOsTGiNmPbDoCTC04N8yVl914",
  authDomain: "zeeprep01.firebaseapp.com",
  projectId: "zeeprep01",
  storageBucket: "zeeprep01.firebasestorage.app",
  messagingSenderId: "1032565153081",
  appId: "1:1032565153081:web:48015a20f9cb2ad345dce8",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const targetEmail = "pa1@skillizee.io";

const roleInvitations = [
  {
    role: "admin",
    subject: "Administrative Invitation: Platform Access for Cambridge Court World School",
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #F8FAFC; padding: 30px;">
        <div style="max-width: 580px; margin: 0 auto; background: #FFFFFF; border-radius: 24px; padding: 32px; border: 1px solid #E2E8F0;">
          <span style="background: #EEF2FF; color: #4F46E5; font-size: 11px; font-weight: 900; padding: 4px 12px; border-radius: 12px;">CAMBRIDGE COURT WORLD SCHOOL</span>
          <h2 style="color: #0F172A; margin-top: 12px;">Administrative Invitation</h2>
          <p style="color: #475569;">The Super Administrator has appointed you as an <strong>Administrator</strong> for Cambridge Court World School on ZeePrep.</p>
          <div style="background: #F8FAFC; padding: 16px; border-radius: 14px; margin: 16px 0; border: 1px solid #E2E8F0;">
            <p style="margin: 4px 0;"><strong>Email:</strong> pa1@skillizee.io</p>
            <p style="margin: 4px 0;"><strong>Role:</strong> ADMINISTRATOR</p>
          </div>
          <div style="text-align: center; margin-top: 24px;">
            <a href="https://zeeprep01.web.app/login" style="background: #4F46E5; color: #FFFFFF; font-weight: 800; padding: 14px 28px; border-radius: 12px; text-decoration: none; display: inline-block;">Activate Admin Account & Login &rarr;</a>
          </div>
        </div>
      </div>
    `,
  },
  {
    role: "teacher",
    subject: "Faculty Invitation: Teach & Monitor Assessments at Cambridge Court International School",
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #F8FAFC; padding: 30px;">
        <div style="max-width: 580px; margin: 0 auto; background: #FFFFFF; border-radius: 24px; padding: 32px; border: 1px solid #E2E8F0;">
          <span style="background: #EEF2FF; color: #4F46E5; font-size: 11px; font-weight: 900; padding: 4px 12px; border-radius: 12px;">CAMBRIDGE COURT INTERNATIONAL SCHOOL</span>
          <h2 style="color: #0F172A; margin-top: 12px;">Faculty Member Invitation</h2>
          <p style="color: #475569;">The Super Administrator has created your official <strong>Teacher Account</strong> for Cambridge Court International School on ZeePrep.</p>
          <div style="background: #F8FAFC; padding: 16px; border-radius: 14px; margin: 16px 0; border: 1px solid #E2E8F0;">
            <p style="margin: 4px 0;"><strong>Email:</strong> pa1@skillizee.io</p>
            <p style="margin: 4px 0;"><strong>Role:</strong> TEACHER / FACULTY</p>
          </div>
          <div style="text-align: center; margin-top: 24px;">
            <a href="https://zeeprep01.web.app/login" style="background: #4F46E5; color: #FFFFFF; font-weight: 800; padding: 14px 28px; border-radius: 12px; text-decoration: none; display: inline-block;">Activate Faculty Account & Login &rarr;</a>
          </div>
        </div>
      </div>
    `,
  },
  {
    role: "student",
    subject: "Official Student Enrollment: ZeePrep Exam Portal - Cambridge Court High School",
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #F8FAFC; padding: 30px;">
        <div style="max-width: 580px; margin: 0 auto; background: #FFFFFF; border-radius: 24px; padding: 32px; border: 1px solid #E2E8F0;">
          <span style="background: #EEF2FF; color: #4F46E5; font-size: 11px; font-weight: 900; padding: 4px 12px; border-radius: 12px;">CAMBRIDGE COURT HIGH SCHOOL</span>
          <h2 style="color: #0F172A; margin-top: 12px;">Official Student Enrollment</h2>
          <p style="color: #475569;">You have been enrolled as a <strong>Student</strong> at Cambridge Court High School on the ZeePrep Exam Portal.</p>
          <div style="background: #F8FAFC; padding: 16px; border-radius: 14px; margin: 16px 0; border: 1px solid #E2E8F0;">
            <p style="margin: 4px 0;"><strong>Email:</strong> pa1@skillizee.io</p>
            <p style="margin: 4px 0;"><strong>Role:</strong> STUDENT</p>
          </div>
          <div style="text-align: center; margin-top: 24px;">
            <a href="https://zeeprep01.web.app/login" style="background: #4F46E5; color: #FFFFFF; font-weight: 800; padding: 14px 28px; border-radius: 12px; text-decoration: none; display: inline-block;">Activate Student Account & Access Portal &rarr;</a>
          </div>
        </div>
      </div>
    `,
  },
];

async function dispatchRoleInvitations() {
  console.log(`Dispatching role-specific invitations for Admin, Teacher, Student to ${targetEmail}...`);
  for (const inv of roleInvitations) {
    try {
      await addDoc(collection(db, "mail"), {
        to: [targetEmail],
        message: {
          subject: inv.subject,
          html: inv.html,
        },
        createdAt: serverTimestamp(),
      });
      console.log(`✓ Queued [${inv.role.toUpperCase()} INVITATION]: ${inv.subject}`);
    } catch (e) {
      console.error(`✗ Error dispatching [${inv.role}]:`, e);
    }
  }
}

dispatchRoleInvitations();
