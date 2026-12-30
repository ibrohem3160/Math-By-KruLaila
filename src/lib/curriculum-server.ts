import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  parseCheckpoints,
  parseExtraVideos,
  type LessonRecord,
  type ObecIndicatorRecord,
  type SubjectRecord,
  type SubjectType,
} from "@/lib/curriculum";
import { parseContentByLevel } from "@/lib/difficulty";

async function getCurriculumDb() {
  if (hasServiceRoleKey()) {
    return createServiceRoleClient();
  }
  return await createServerSupabaseClient();
}

export async function getCrossGradeLibraryEnabled(): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;

  try {
    const db = await getCurriculumDb();
    const { data, error } = await db
      .from("system_settings")
      .select("value")
      .eq("key", "cross_grade_library_enabled")
      .maybeSingle<{ value: unknown }>();

    if (error || !data) return true;

    if (typeof data.value === "boolean") return data.value;
    if (typeof data.value === "string") {
      return data.value.toLowerCase() !== "false";
    }
    return Boolean(data.value);
  } catch {
    return true;
  }
}

export interface SubjectWithLessons extends SubjectRecord {
  lessons: LessonRecord[];
}

interface RawLessonJoinRow {
  id: string;
  subject_id: string;
  indicator_id: string | null;
  chapter_no: number;
  title: string;
  youtube_url: string | null;
  extra_videos_json: unknown;
  checkpoints_json: unknown;
  content_by_level_json?: unknown;
  desmos_url: string | null;
  drive_pdf_url: string | null;
  notebooklm_audio_url: string | null;
  gem_tutor_url: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  obec_indicators:
    | {
        id: string;
        subject_id: string;
        indicator_code: string;
        description: string;
      }
    | Array<{
        id: string;
        subject_id: string;
        indicator_code: string;
        description: string;
      }>
    | null;
  subjects?:
    | {
        id: string;
        grade_level: number;
        subject_type: SubjectType;
        code: string;
        name: string;
      }
    | Array<{
        id: string;
        grade_level: number;
        subject_type: SubjectType;
        code: string;
        name: string;
      }>
    | null;
}

function mapRawLesson(row: RawLessonJoinRow): LessonRecord {
  const indicatorRaw = Array.isArray(row.obec_indicators)
    ? row.obec_indicators[0] ?? null
    : row.obec_indicators;

  const subjectRaw = row.subjects
    ? Array.isArray(row.subjects)
      ? row.subjects[0] ?? null
      : row.subjects
    : null;

  return {
    id: row.id,
    subject_id: row.subject_id,
    indicator_id: row.indicator_id,
    chapter_no: row.chapter_no,
    title: row.title,
    youtube_url: row.youtube_url,
    extra_videos_json: parseExtraVideos(row.extra_videos_json),
    checkpoints_json: parseCheckpoints(row.checkpoints_json),
    content_by_level_json: parseContentByLevel(row.content_by_level_json),
    desmos_url: row.desmos_url,
    drive_pdf_url: row.drive_pdf_url,
    notebooklm_audio_url: row.notebooklm_audio_url,
    gem_tutor_url: row.gem_tutor_url,
    is_published: row.is_published,
    created_at: row.created_at,
    updated_at: row.updated_at,
    indicator: indicatorRaw as ObecIndicatorRecord | null,
    subject: subjectRaw as SubjectRecord | null,
  };
}

export async function getSubjectsWithPublishedLessons(options?: {
  gradeLevel?: number;
}): Promise<SubjectWithLessons[]> {
  if (!isSupabaseConfigured()) return [];

  const db = await getCurriculumDb();

  let subjectQuery = db
    .from("subjects")
    .select("id, grade_level, subject_type, code, name, created_at")
    .order("grade_level", { ascending: true })
    .order("subject_type", { ascending: true })
    .order("code", { ascending: true });

  if (options?.gradeLevel) {
    subjectQuery = subjectQuery.eq("grade_level", options.gradeLevel);
  }

  const { data: subjects, error: subjectError } =
    await subjectQuery.returns<SubjectRecord[]>();

  if (subjectError || !subjects || subjects.length === 0) {
    return [];
  }

  const subjectIds = subjects.map((s) => s.id);
  const { data: lessonsRaw, error: lessonError } = await db
    .from("lessons")
    .select(
      `
      id,
      subject_id,
      indicator_id,
      chapter_no,
      title,
      youtube_url,
      extra_videos_json,
      checkpoints_json,
      content_by_level_json,
      desmos_url,
      drive_pdf_url,
      notebooklm_audio_url,
      gem_tutor_url,
      is_published,
      created_at,
      updated_at,
      obec_indicators (
        id,
        subject_id,
        indicator_code,
        description
      )
    `
    )
    .in("subject_id", subjectIds)
    .eq("is_published", true)
    .order("chapter_no", { ascending: true })
    .returns<RawLessonJoinRow[]>();

  const lessonsBySubject = new Map<string, LessonRecord[]>();
  if (!lessonError && lessonsRaw) {
    for (const row of lessonsRaw) {
      const mapped = mapRawLesson(row);
      const list = lessonsBySubject.get(mapped.subject_id) ?? [];
      list.push(mapped);
      lessonsBySubject.set(mapped.subject_id, list);
    }
  }

  return subjects.map((subject) => ({
    ...subject,
    lessons: lessonsBySubject.get(subject.id) ?? [],
  }));
}

export async function getLessonById(
  lessonId: string,
  options?: { includeUnpublished?: boolean }
): Promise<LessonRecord | null> {
  if (!isSupabaseConfigured()) return null;

  const db = await getCurriculumDb();
  let query = db
    .from("lessons")
    .select(
      `
      id,
      subject_id,
      indicator_id,
      chapter_no,
      title,
      youtube_url,
      extra_videos_json,
      checkpoints_json,
      content_by_level_json,
      desmos_url,
      drive_pdf_url,
      notebooklm_audio_url,
      gem_tutor_url,
      is_published,
      created_at,
      updated_at,
      obec_indicators (
        id,
        subject_id,
        indicator_code,
        description
      ),
      subjects (
        id,
        grade_level,
        subject_type,
        code,
        name
      )
    `
    )
    .eq("id", lessonId);

  if (!options?.includeUnpublished) {
    query = query.eq("is_published", true);
  }

  const { data, error } = await query.maybeSingle<RawLessonJoinRow>();
  if (error || !data) return null;

  return mapRawLesson(data);
}
