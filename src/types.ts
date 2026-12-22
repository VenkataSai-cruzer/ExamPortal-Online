// Shared types mirroring supabase/schema.sql. Every tenant row carries
// faculty_id; queries filter by it and RLS enforces it server-side.

export type Difficulty = 'easy' | 'medium' | 'hard';
export type OptionKey = 'A' | 'B' | 'C' | 'D';
export type ExamStatus = 'draft' | 'published' | 'closed';
export type AttemptStatus = 'in_progress' | 'submitted' | 'auto_submitted' | 'flagged';
export type ResultsVisibility = 'manual' | 'immediate' | 'hidden';

export interface Profile {
  id: string; full_name: string; institution: string;
  storage_quota_bytes: number; created_at: string;
}
export interface Subject { id: string; faculty_id: string; name: string; created_at: string }
export interface Section { id: string; faculty_id: string; name: string; created_at: string }
export interface Question {
  id: string; faculty_id: string; subject_id: string | null; body: string;
  options: Record<OptionKey, string>; correct_option: OptionKey;
  difficulty: Difficulty; marks: number; created_at: string;
}
export interface Exam {
  id: string; faculty_id: string; subject_id: string | null; section_id: string | null;
  title: string; duration_minutes: number; status: ExamStatus; is_practice: boolean;
  results_published: boolean; total_questions: number; shuffle_questions: boolean;
  negative_marking: number; results_visibility: ResultsVisibility;
  webcam_required: boolean; seb_required: boolean; created_at: string;
}
export interface ExamQuestion { exam_id: string; question_id: string; faculty_id: string; position: number }
export interface JoinLink {
  id: string; faculty_id: string; exam_id: string; token_hash: string;
  expires_at: string; revoked_at: string | null; created_at: string;
}
export interface Attempt {
  id: string; faculty_id: string; exam_id: string; student_id: string;
  student_name: string | null; registration_number: string | null;
  status: AttemptStatus; question_order: string[]; started_at: string;
  expires_at: string; submitted_at: string | null; score: number | null; max_score: number | null;
  percentage: number | null; passed: boolean | null;
}
export interface Answer {
  id: string; faculty_id: string; attempt_id: string; question_id: string;
  selected_option: OptionKey | null; updated_at: string;
}
export interface ExamEvent {
  id: string; faculty_id: string; exam_id: string | null; attempt_id: string | null;
  event_type: string; detail: Record<string, unknown>; created_at: string;
}

// --- Student Edge Function contracts (students have no table access) ---
// student-join   POST {token, fullName, registrationNumber}
//   -> {attemptId, attemptToken, exam:{title,durationMinutes,webcamRequired},
//       questions: StudentQuestion[], answers: Record<questionId, OptionKey>,
//       expiresAt, resumed}
// student-submit POST {action:'get'|'autosave'|'event'|'snapshot'|'submit',
//                      attemptId, attemptToken, answers?, event?}
//   get -> same payload as join; autosave -> {saved:true};
//   submit -> {submitted:true, score?, maxScore?} (score only if visible)
export interface StudentQuestion {
  id: string; body: string; options: Record<OptionKey, string>;
  difficulty: Difficulty; marks: number; // never correct_option
}
export interface StudentExamPayload {
  attemptId: string; attemptToken?: string;
  exam: { title: string; durationMinutes: number; webcamRequired: boolean };
  questions: StudentQuestion[]; answers: Record<string, OptionKey>;
  expiresAt: string; resumed?: boolean; remainingSeconds?: number; status?: AttemptStatus;
}
