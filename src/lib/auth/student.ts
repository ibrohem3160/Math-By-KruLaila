import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import {
  createServiceRoleClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";

export const STUDENT_SESSION_COOKIE = "krulaila_student_session";
const BCRYPT_ROUNDS = 10;
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 วัน

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_REGEX = /^[0-9a-f]{64}$/i;

export interface AuthenticatedStudent {
  id: string;
  student_code: string;
  full_name: string;
  nickname: string | null;
  avatar_url: string | null;
  exp_points: number;
  last_login_at: string | null;
  classroom: {
    id: string;
    grade_level: number;
    room_number: string;
    term: {
      id: string;
      year: number;
      semester: number;
      is_active: boolean;
    } | null;
  } | null;
}

export type StudentSessionResult =
  | { status: "authenticated"; student: AuthenticatedStudent }
  | { status: "session_replaced" }
  | { status: "unauthenticated" }
  | { status: "unconfigured" };

export async function hashPin(pin: string): Promise<string> {
  return bcrypt.hash(pin.trim(), BCRYPT_ROUNDS);
}

export async function verifyPin(pin: string, pinHash: string): Promise<boolean> {
  return bcrypt.compare(pin.trim(), pinHash);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function formatSessionCookieValue(
  studentId: string,
  token: string
): string {
  return `${studentId}.${token}`;
}

export function parseSessionCookieValue(
  rawValue?: string | null
): { studentId: string; token: string } | null {
  if (!rawValue) return null;
  const dotIndex = rawValue.indexOf(".");
  if (dotIndex === -1) return null;

  const studentId = rawValue.slice(0, dotIndex);
  const token = rawValue.slice(dotIndex + 1);

  if (!UUID_REGEX.test(studentId) || !TOKEN_REGEX.test(token)) {
    return null;
  }

  return { studentId, token };
}

export function safeTokenEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function setStudentSessionCookie(
  response: NextResponse,
  studentId: string,
  token: string
) {
  response.cookies.set(
    STUDENT_SESSION_COOKIE,
    formatSessionCookieValue(studentId, token),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    }
  );
}

export function clearStudentSessionCookie(response: NextResponse) {
  response.cookies.set(STUDENT_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

interface RawStudentRow {
  id: string;
  student_code: string;
  full_name: string;
  nickname: string | null;
  avatar_url: string | null;
  exp_points: number;
  active_session_token: string | null;
  last_login_at: string | null;
  classrooms:
    | {
        id: string;
        grade_level: number;
        room_number: string;
        academic_terms:
          | {
              id: string;
              year: number;
              semester: number;
              is_active: boolean;
            }
          | Array<{
              id: string;
              year: number;
              semester: number;
              is_active: boolean;
            }>
          | null;
      }
    | Array<{
        id: string;
        grade_level: number;
        room_number: string;
        academic_terms:
          | {
              id: string;
              year: number;
              semester: number;
              is_active: boolean;
            }
          | Array<{
              id: string;
              year: number;
              semester: number;
              is_active: boolean;
            }>
          | null;
      }>
    | null;
}

/**
 * ตรวจสอบ Single Active Session ของนักเรียนจาก HTTP-only cookie เทียบกับฐานข้อมูล
 * หาก token ใน cookie ไม่ตรงกับ active_session_token ล่าสุดในฐานข้อมูล จะคืน status: "session_replaced"
 */
export async function getVerifiedStudentSession(): Promise<StudentSessionResult> {
  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(STUDENT_SESSION_COOKIE)?.value;
  const parsed = parseSessionCookieValue(rawCookie);

  if (!parsed) {
    return { status: "unauthenticated" };
  }

  if (!hasServiceRoleKey()) {
    return { status: "unconfigured" };
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("students")
    .select(
      `
      id,
      student_code,
      full_name,
      nickname,
      avatar_url,
      exp_points,
      active_session_token,
      last_login_at,
      classrooms (
        id,
        grade_level,
        room_number,
        academic_terms (
          id,
          year,
          semester,
          is_active
        )
      )
    `
    )
    .eq("id", parsed.studentId)
    .maybeSingle<RawStudentRow>();

  if (error || !data) {
    return { status: "unauthenticated" };
  }

  if (
    !data.active_session_token ||
    !safeTokenEquals(data.active_session_token, parsed.token)
  ) {
    return { status: "session_replaced" };
  }

  const classroomRaw = Array.isArray(data.classrooms)
    ? data.classrooms[0] ?? null
    : data.classrooms;

  const termRaw = classroomRaw
    ? Array.isArray(classroomRaw.academic_terms)
      ? classroomRaw.academic_terms[0] ?? null
      : classroomRaw.academic_terms
    : null;

  return {
    status: "authenticated",
    student: {
      id: data.id,
      student_code: data.student_code,
      full_name: data.full_name,
      nickname: data.nickname,
      avatar_url: data.avatar_url,
      exp_points: data.exp_points,
      last_login_at: data.last_login_at,
      classroom: classroomRaw
        ? {
            id: classroomRaw.id,
            grade_level: classroomRaw.grade_level,
            room_number: classroomRaw.room_number,
            term: termRaw,
          }
        : null,
    },
  };
}
