import { SECURITY_AUDIT_ACTIONS } from "@/lib/audit-actions";

/** Names that read wrong as the plain sentence form of their constant. */
const LABELS: Record<string, string> = {
  LOGIN_DENIED: "Sign-in failed",
  IMPERSONATION_START: "Admin opened an account",
  IMPERSONATION_END: "Admin left an account",
  ADMIN_SCHOOL_VIEW: "Admin viewed this school",
  ADMIN_EMAIL_SEND: "Admin sent an email",
  CHAT_ADMIN_VIEW: "Admin viewed a chat",
  CHAT_MESSAGE_MODERATE: "Chat message removed",
  PASSWORD_CHANGE: "Password changed",
  PASSWORD_RESET_REQUEST: "Password reset requested",
  EMAIL_CHANGE: "Email changed",
  SCHOOL_HEAD_CREDENTIAL_REGENERATED: "School Head sign-in details renewed",
  SCHOOL_HEAD_PASSWORD_RESET_DEFAULT: "School Head password reset to default",
  SCHOOL_HEAD_PASSWORD_VIEWED: "School Head password viewed",
  TEACHER_PASSWORD_RESET: "Teacher password reset",
  SCHOOL_CREATE: "School added",
  SCHOOL_DELETE: "School removed",
  SCHOOL_RESTORE: "School restored",
  SCHOOL_SET_ACTIVE: "School turned on or off",
  TEACHER_APPROVE: "Teacher approved",
  TEACHER_REJECT: "Teacher rejected",
  TEACHER_DEACTIVATE: "Teacher deactivated",
  TEACHER_REACTIVATE: "Teacher reactivated",
  TEACHER_REMOVE: "Teacher removed",
  TEACHER_INVITE: "Teacher invited",
  TEACHER_INVITE_REVOKE: "Teacher invite cancelled",
  ARCHIVE_TEACHER_RESTORE: "Teacher restored",
  ARCHIVE_TEACHER_PURGE: "Teacher deleted for good",
  ARCHIVE_LEARNER_RESTORE: "Learner restored",
  ARCHIVE_LEARNER_PURGE: "Learner deleted for good",
  LEARNER_DELETE: "Learner deleted",
  LEARNER_TRANSFER_CROSS_SCHOOL: "Learner moved to another school",
  STAFF_SCHOOL_TRANSFER_ACCEPTED: "Teacher moved to another school",
  IMPORT_LEARNERS: "Learners imported",
  EXPORT_LEARNERS_EXCEL: "Learners exported to Excel",
  EXPORT_PRINTABLE_REPORT: "Printable report exported",
  TERM_GRADES_EXPORT: "Term grades exported",
  KINDER_COMPETENCY_EXPORT: "Kindergarten checklist exported",
  SUMMARY_EXPORT: "Summary exported",
  ARAL_MOSY_EXPORT: "MOSY Report exported",
  TEACHER_TASKS_EXPORT: "Compliance list exported",
  TEACHER_LIST_EXPORT: "Teacher list exported",
  SCHOOL_HEAD_LIST_EXPORT: "School Head list exported",
  USER_AVATAR_MODERATE_REMOVE: "Profile photo removed",
  UNLOCK_GRANT_ISSUE: "Editing unlocked for a teacher",
  UNLOCK_GRANT_REVOKE: "Editing unlock ended for a teacher",
  UNLOCK_SCHOOL_GRANT_ISSUE: "Editing unlocked for the school",
  UNLOCK_SCHOOL_GRANT_REVOKE: "Editing unlock ended for the school",
  TERM_WINDOW_OVERRIDE_SET: "Term dates changed",
};

/** An audit action in words: "Admin opened an account", not `IMPERSONATION_START`. */
export function auditActionLabel(action: string): string {
  const known = LABELS[action];
  if (known) return known;
  const words = action.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Recorded actions whose words contain `q`, so a search finds what the page shows. */
export function auditActionsMatching(q: string): string[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  return SECURITY_AUDIT_ACTIONS.filter((a) => auditActionLabel(a).toLowerCase().includes(needle));
}

/** "SchoolYear" → "School year". */
export function auditResourceLabel(resource: string): string {
  const words = resource.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
