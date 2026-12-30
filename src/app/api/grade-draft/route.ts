import { NextResponse, type NextRequest, connection } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin";
import {
  interpolateMathTemplate,
  type AnswerKeyJson,
  type RenderedParamsRecord,
} from "@/lib/exam-engine";

const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };
const BUCKET_NAME = "student-work";

interface AnswerForGradingRow {
  id: string;
  attempt_id: string;
  question_id: string;
  rendered_params_json: RenderedParamsRecord;
  photo_storage_path: string | null;
  questions:
    | {
        id: string;
        prompt_latex: string;
        answer_key_json: AnswerKeyJson;
        points: number | string;
        q_type: string;
      }
    | Array<{
        id: string;
        prompt_latex: string;
        answer_key_json: AnswerKeyJson;
        points: number | string;
        q_type: string;
      }>
    | null;
  exam_attempts:
    | {
        id: string;
        paper_code: string | null;
        students:
          | { full_name: string; student_code: string }
          | Array<{ full_name: string; student_code: string }>
          | null;
      }
    | Array<{
        id: string;
        paper_code: string | null;
        students:
          | { full_name: string; student_code: string }
          | Array<{ full_name: string; student_code: string }>
          | null;
      }>
    | null;
}

interface GeminiDraftResult {
  paper_code_matched: boolean;
  suggested_score: number;
  feedback_thai: string;
}

function parseGeminiJson(rawText: string): GeminiDraftResult | null {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as Partial<GeminiDraftResult>;
    if (
      typeof parsed.paper_code_matched === "boolean" &&
      typeof parsed.suggested_score === "number" &&
      Number.isFinite(parsed.suggested_score) &&
      typeof parsed.feedback_thai === "string"
    ) {
      return {
        paper_code_matched: parsed.paper_code_matched,
        suggested_score: parsed.suggested_score,
        feedback_thai: parsed.feedback_thai.trim(),
      };
    }
  } catch {
    return null;
  }
  return null;
}

export async function POST(request: NextRequest) {
  await connection();

  // ตรวจสิทธิ์คุณครู (Admin Whitelist) เท่านั้น
  const auth = await requireAdminApi();
  if ("errorResponse" in auth) return auth.errorResponse;

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiApiKey) {
    return NextResponse.json(
      {
        error:
          "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในไฟล์ .env.local กรุณาเพิ่มคีย์ก่อนใช้งานผู้ช่วยตรวจ AI",
      },
      { status: 503, headers: NO_CACHE }
    );
  }

  let body: { answer_id?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "ข้อมูลคำขอไม่ถูกต้อง" },
      { status: 400, headers: NO_CACHE }
    );
  }

  const answerId =
    typeof body.answer_id === "string" ? body.answer_id.trim() : "";
  if (!answerId) {
    return NextResponse.json(
      { error: "กรุณาระบุ answer_id" },
      { status: 400, headers: NO_CACHE }
    );
  }

  const { data: answerRow, error: answerError } = await auth.db
    .from("answers")
    .select(
      `
      id,
      attempt_id,
      question_id,
      rendered_params_json,
      photo_storage_path,
      questions (
        id,
        prompt_latex,
        answer_key_json,
        points,
        q_type
      ),
      exam_attempts (
        id,
        paper_code,
        students (
          full_name,
          student_code
        )
      )
    `
    )
    .eq("id", answerId)
    .maybeSingle<AnswerForGradingRow>();

  if (answerError || !answerRow) {
    return NextResponse.json(
      { error: "ไม่พบรายการคำตอบนี้" },
      { status: 404, headers: NO_CACHE }
    );
  }

  if (!answerRow.photo_storage_path) {
    return NextResponse.json(
      { error: "คำตอบนี้ไม่มีไฟล์รูปภาพวิธีทำ (อาจถูกล้างพื้นที่แล้วหรือยังไม่ได้อัปโหลด)" },
      { status: 400, headers: NO_CACHE }
    );
  }

  const question = Array.isArray(answerRow.questions)
    ? answerRow.questions[0]
    : answerRow.questions;
  const attempt = Array.isArray(answerRow.exam_attempts)
    ? answerRow.exam_attempts[0]
    : answerRow.exam_attempts;

  if (!question || !attempt) {
    return NextResponse.json(
      { error: "ข้อมูลโจทย์หรือรอบสอบไม่สมบูรณ์" },
      { status: 404, headers: NO_CACHE }
    );
  }

  // ดาวน์โหลดรูปถ่ายสมุดจาก Supabase Storage (Private Bucket)
  const { data: fileBlob, error: downloadError } = await auth.db.storage
    .from(BUCKET_NAME)
    .download(answerRow.photo_storage_path);

  if (downloadError || !fileBlob) {
    return NextResponse.json(
      {
        error: `ไม่สามารถดาวน์โหลดรูปจาก Storage ได้: ${downloadError?.message ?? "ไม่พบไฟล์"}`,
      },
      { status: 500, headers: NO_CACHE }
    );
  }

  const mimeType = fileBlob.type || "image/jpeg";
  const base64Image = Buffer.from(await fileBlob.arrayBuffer()).toString(
    "base64"
  );

  // แทนค่าตัวเลข Dynamic Math ที่นักเรียนคนนี้สุ่มได้ลงในโจทย์และเฉลย
  const vars = answerRow.rendered_params_json?.vars ?? {};
  const renderedPrompt = interpolateMathTemplate(question.prompt_latex, vars);
  const answerKey = question.answer_key_json ?? {};
  const renderedRubric = answerKey.rubric
    ? interpolateMathTemplate(answerKey.rubric, vars)
    : "";
  const renderedExplanation = answerKey.explanation_latex
    ? interpolateMathTemplate(answerKey.explanation_latex, vars)
    : "";
  const maxPoints = Number(question.points) || 1;
  const expectedPaperCode = attempt.paper_code?.trim() || "(ไม่ได้ระบุ)";

  const varSummary =
    Object.keys(vars).length > 0
      ? Object.entries(vars)
          .map(([k, v]) => `${k} = ${v}`)
          .join(", ")
      : "ไม่มีตัวแปรสุ่ม";

  const gradingInstruction = [
    "คุณคือผู้ช่วยตรวจข้อสอบคณิตศาสตร์ของ \"คุณครูลัยลา\" (ระดับชั้น ม.1–ม.6)",
    "หน้าที่ของคุณคือตรวจร่างเบื้องต้นจากภาพถ่ายลายมือแสดงวิธีทำในสมุดของนักเรียน แล้วส่งคืนผลลัพธ์เป็น JSON ตามโครงสร้างที่กำหนดเท่านั้น",
    "",
    `1. รหัสประจำตัวกระดาษที่คาดหวัง (มุมขวาบน): ${expectedPaperCode}`,
    "   - ตรวจสอบว่าในภาพมีรหัสนี้เขียนอยู่ชัดเจนหรือไม่ หากไม่พบหรือไม่ตรงกัน ให้ตั้ง paper_code_matched = false และระบุคำเตือนใน feedback_thai",
    `2. โจทย์ที่นักเรียนคนนี้ได้รับ (หลังสุ่มตัวเลขแล้ว): ${renderedPrompt}`,
    `   - ค่าตัวแปรสุ่มของนักเรียนคนนี้: ${varSummary}`,
    `3. คะแนนเต็ม: ${maxPoints} คะแนน`,
    `4. เกณฑ์รูบริก / เฉลยอ้างอิง: ${renderedRubric || renderedExplanation || "ให้ตรวจตามหลักคณิตศาสตร์ที่ถูกต้อง"}`,
    renderedExplanation && renderedRubric
      ? `   - คำอธิบายวิธีคิดเพิ่มเติม: ${renderedExplanation}`
      : "",
    "",
    "กติกาการให้คะแนน:",
    "- พิจารณาความถูกต้องของขั้นตอนวิธีคิดและคำตอบสุดท้ายตามตัวเลขของนักเรียนคนนี้เท่านั้น",
    "- ให้คะแนนได้ระหว่าง 0 ถึงคะแนนเต็ม (ทศนิยมครั้งละ 0.5 ได้)",
    "- feedback_thai ให้เขียนภาษาไทยสุภาพ ให้กำลังใจ ชี้จุดที่ทำถูกและจุดที่ควรปรับปรุงอย่างชัดเจน (ไม่เกิน 4 ประโยค)",
  ]
    .filter(Boolean)
    .join("\n");

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

  let geminiResponse: Response;
  try {
    geminiResponse = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: gradingInstruction },
              {
                inlineData: {
                  mimeType,
                  data: base64Image,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              paper_code_matched: { type: "BOOLEAN" },
              suggested_score: { type: "NUMBER" },
              feedback_thai: { type: "STRING" },
            },
            required: [
              "paper_code_matched",
              "suggested_score",
              "feedback_thai",
            ],
          },
        },
      }),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "ไม่สามารถเชื่อมต่อ Gemini API ได้";
    return NextResponse.json({ error: message }, { status: 502, headers: NO_CACHE });
  }

  if (!geminiResponse.ok) {
    const errorText = await geminiResponse.text().catch(() => "");
    return NextResponse.json(
      {
        error: `Gemini API ตอบกลับผิดพลาด (${geminiResponse.status}): ${errorText.slice(0, 300)}`,
      },
      { status: 502, headers: NO_CACHE }
    );
  }

  const geminiData = (await geminiResponse.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  const rawText =
    geminiData.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  const parsed = parseGeminiJson(rawText);

  if (!parsed) {
    return NextResponse.json(
      {
        error: "ไม่สามารถแปลงผลลัพธ์ JSON จาก Gemini ได้ กรุณาลองกดตรวจร่างใหม่อีกครั้ง",
        raw: rawText.slice(0, 300),
      },
      { status: 502, headers: NO_CACHE }
    );
  }

  // จำกัดคะแนนที่ AI เสนอให้อยู่ในช่วง 0 ถึง maxPoints และปัดเป็นทศนิยม 2 ตำแหน่ง
  const clampedScore =
    Math.round(Math.min(maxPoints, Math.max(0, parsed.suggested_score)) * 100) /
    100;

  const badgeText = parsed.paper_code_matched
    ? `[โค้ดกระดาษตรง: ${expectedPaperCode}]`
    : `[แจ้งเตือน: ไม่พบ/ไม่ตรงโค้ด ${expectedPaperCode}]`;
  const formattedFeedback = `${badgeText} ${parsed.feedback_thai}`;

  const { error: updateError } = await auth.db
    .from("answers")
    .update({
      ai_draft_score: clampedScore,
      ai_draft_feedback: formattedFeedback,
    })
    .eq("id", answerRow.id);

  if (updateError) {
    return NextResponse.json(
      { error: `บันทึกร่างคะแนน AI ไม่สำเร็จ: ${updateError.message}` },
      { status: 500, headers: NO_CACHE }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      paper_code_matched: parsed.paper_code_matched,
      suggested_score: clampedScore,
      feedback_thai: parsed.feedback_thai,
      ai_draft_score: clampedScore,
      ai_draft_feedback: formattedFeedback,
    },
    { status: 200, headers: NO_CACHE }
  );
}
