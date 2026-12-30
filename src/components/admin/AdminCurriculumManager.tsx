"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  Bot,
  CheckCircle2,
  Code2,
  Compass,
  ExternalLink,
  FileJson,
  FileText,
  Globe,
  Headphones,
  ListChecks,
  Loader2,
  LogOut,
  Pencil,
  PlaySquare,
  Plus,
  Save,
  Tag,
  Trash2,
  Video,
} from "lucide-react";
import {
  formatSeconds,
  formatSubjectType,
  parseCheckpoints,
  parseExtraVideos,
  type ExtraVideoItem,
  type LessonRecord,
  type ObecIndicatorRecord,
  type SubjectRecord,
  type SubjectType,
  type VideoCheckpointItem,
} from "@/lib/curriculum";
import { AdminSubNav } from "./AdminSubNav";
import { JsonBulkImportModal } from "./JsonBulkImportModal";

interface AdminCurriculumManagerProps {
  adminEmail: string;
  adminName: string | null;
}

interface LessonFormState {
  id: string | null;
  chapter_no: string;
  title: string;
  indicator_id: string;
  youtube_url: string;
  extra_videos: ExtraVideoItem[];
  checkpoints: VideoCheckpointItem[];
  checkpoints_raw_json: string;
  desmos_url: string;
  drive_pdf_url: string;
  notebooklm_audio_url: string;
  gem_tutor_url: string;
  is_published: boolean;
}

function createEmptyLessonForm(nextChapterNo = 1): LessonFormState {
  return {
    id: null,
    chapter_no: String(nextChapterNo),
    title: "",
    indicator_id: "",
    youtube_url: "",
    extra_videos: [],
    checkpoints: [],
    checkpoints_raw_json: "[]",
    desmos_url: "",
    drive_pdf_url: "",
    notebooklm_audio_url: "",
    gem_tutor_url: "",
    is_published: true,
  };
}

function lessonToFormState(lesson: LessonRecord): LessonFormState {
  const extraVideos = parseExtraVideos(lesson.extra_videos_json);
  const checkpoints = parseCheckpoints(lesson.checkpoints_json);
  return {
    id: lesson.id,
    chapter_no: String(lesson.chapter_no),
    title: lesson.title,
    indicator_id: lesson.indicator_id ?? "",
    youtube_url: lesson.youtube_url ?? "",
    extra_videos: extraVideos,
    checkpoints,
    checkpoints_raw_json: JSON.stringify(checkpoints, null, 2),
    desmos_url: lesson.desmos_url ?? "",
    drive_pdf_url: lesson.drive_pdf_url ?? "",
    notebooklm_audio_url: lesson.notebooklm_audio_url ?? "",
    gem_tutor_url: lesson.gem_tutor_url ?? "",
    is_published: lesson.is_published,
  };
}

export function AdminCurriculumManager({
  adminEmail,
  adminName,
}: AdminCurriculumManagerProps) {
  const router = useRouter();

  const [crossGradeEnabled, setCrossGradeEnabled] = useState(true);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [subjectsLoaded, setSubjectsLoaded] = useState(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");

  const [indicators, setIndicators] = useState<ObecIndicatorRecord[]>([]);
  const [lessons, setLessons] = useState<LessonRecord[]>([]);
  const [loadedSubjectId, setLoadedSubjectId] = useState<string | null>(null);

  // Subject form
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subGrade, setSubGrade] = useState("2");
  const [subType, setSubType] = useState<SubjectType>("basic");
  const [subCode, setSubCode] = useState("");
  const [subName, setSubName] = useState("");

  // Indicator form
  const [indCode, setIndCode] = useState("");
  const [indDesc, setIndDesc] = useState("");

  // Lesson form
  const [lessonForm, setLessonForm] = useState<LessonFormState>(() =>
    createEmptyLessonForm(1)
  );
  const [checkpointEditorMode, setCheckpointEditorMode] = useState<
    "visual" | "json"
  >("visual");
  const [extraVideoTitle, setExtraVideoTitle] = useState("");
  const [extraVideoUrl, setExtraVideoUrl] = useState("");

  // Visual checkpoint quick-add form
  const [cpTimeSec, setCpTimeSec] = useState("60");
  const [cpQuestion, setCpQuestion] = useState("");
  const [cpChoice0, setCpChoice0] = useState("");
  const [cpChoice1, setCpChoice1] = useState("");
  const [cpChoice2, setCpChoice2] = useState("");
  const [cpChoice3, setCpChoice3] = useState("");
  const [cpCorrectIndex, setCpCorrectIndex] = useState("0");
  const [cpExplanation, setCpExplanation] = useState("");
  const [cpExpReward, setCpExpReward] = useState("10");

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
  }, []);

  // Load settings & subjects initially
  useEffect(() => {
    let active = true;

    fetch("/api/admin/settings", { cache: "no-store" })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        const payload = data as {
          cross_grade_library_enabled?: boolean;
          error?: string;
        };
        if (ok && typeof payload.cross_grade_library_enabled === "boolean") {
          setCrossGradeEnabled(payload.cross_grade_library_enabled);
        }
      })
      .finally(() => {
        if (active) setSettingsLoaded(true);
      });

    fetch("/api/admin/subjects", { cache: "no-store" })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        const payload = data as { subjects?: SubjectRecord[]; error?: string };
        if (!ok) {
          showNotice("error", payload.error ?? "โหลดรายวิชาไม่สำเร็จ");
          return;
        }
        const list = payload.subjects ?? [];
        setSubjects(list);
        if (list.length > 0) {
          setSelectedSubjectId(list[0].id);
        }
      })
      .catch(() => {
        if (active) showNotice("error", "ไม่สามารถโหลดรายวิชาได้");
      })
      .finally(() => {
        if (active) setSubjectsLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [showNotice]);

  // Load indicators & lessons whenever selectedSubjectId changes
  useEffect(() => {
    if (!selectedSubjectId) return;
    let active = true;

    Promise.all([
      fetch(
        `/api/admin/indicators?subject_id=${encodeURIComponent(selectedSubjectId)}`,
        { cache: "no-store" }
      ).then((r) => r.json()),
      fetch(
        `/api/admin/lessons?subject_id=${encodeURIComponent(selectedSubjectId)}`,
        { cache: "no-store" }
      ).then((r) => r.json()),
    ])
      .then(([indPayload, lesPayload]) => {
        if (!active) return;
        const indList =
          (indPayload as { indicators?: ObecIndicatorRecord[] }).indicators ?? [];
        const lesList =
          (lesPayload as { lessons?: LessonRecord[] }).lessons ?? [];
        setIndicators(indList);
        setLessons(lesList);
      })
      .catch(() => {
        if (active) {
          showNotice("error", "ไม่สามารถโหลดตัวชี้วัดและบทเรียนของรายวิชานี้ได้");
        }
      })
      .finally(() => {
        if (active) setLoadedSubjectId(selectedSubjectId);
      });

    return () => {
      active = false;
    };
  }, [selectedSubjectId, showNotice]);

  const reloadSubjects = useCallback(
    async (preferredId?: string) => {
      const res = await fetch("/api/admin/subjects", { cache: "no-store" });
      const data = (await res.json()) as {
        subjects?: SubjectRecord[];
        error?: string;
      };
      if (!res.ok) {
        showNotice("error", data.error ?? "โหลดรายวิชาไม่สำเร็จ");
        return;
      }
      const list = data.subjects ?? [];
      setSubjects(list);
      setSelectedSubjectId((prev) => {
        if (preferredId && list.some((s) => s.id === preferredId)) {
          return preferredId;
        }
        if (prev && list.some((s) => s.id === prev)) return prev;
        return list[0]?.id ?? "";
      });
    },
    [showNotice]
  );

  const reloadSubjectDetails = useCallback(async (subjectId: string) => {
    if (!subjectId) return;
    const [indRes, lesRes] = await Promise.all([
      fetch(`/api/admin/indicators?subject_id=${encodeURIComponent(subjectId)}`, {
        cache: "no-store",
      }),
      fetch(`/api/admin/lessons?subject_id=${encodeURIComponent(subjectId)}`, {
        cache: "no-store",
      }),
    ]);
    const indData = (await indRes.json()) as {
      indicators?: ObecIndicatorRecord[];
    };
    const lesData = (await lesRes.json()) as { lessons?: LessonRecord[] };
    setIndicators(indData.indicators ?? []);
    setLessons(lesData.lessons ?? []);
    setLoadedSubjectId(subjectId);
  }, []);

  const filteredSubjects = useMemo(() => {
    if (gradeFilter === "all") return subjects;
    const g = Number(gradeFilter);
    return subjects.filter((s) => s.grade_level === g);
  }, [subjects, gradeFilter]);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId]
  );

  const activeIndicators = useMemo(
    () => (selectedSubjectId ? indicators : []),
    [selectedSubjectId, indicators]
  );

  const activeLessons = useMemo(
    () => (selectedSubjectId ? lessons : []),
    [selectedSubjectId, lessons]
  );

  const loadingDetails =
    Boolean(selectedSubjectId) && loadedSubjectId !== selectedSubjectId;

  // --- Toggle Cross-Grade Library ---
  async function handleToggleCrossGrade() {
    const nextValue = !crossGradeEnabled;
    setBusyAction("toggle-library");
    setNotice(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cross_grade_library_enabled: nextValue }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        cross_grade_library_enabled?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showNotice("error", data.error ?? "บันทึกสวิตช์ไม่สำเร็จ");
        return;
      }
      setCrossGradeEnabled(Boolean(data.cross_grade_library_enabled));
      showNotice(
        "success",
        nextValue
          ? "เปิดใช้งานคลังทบทวนข้ามชั้น (ม.1–ม.6) แล้ว นักเรียนสามารถเข้าแท็บ /library ได้"
          : "ปิดใช้งานคลังทบทวนข้ามชั้นแล้ว นักเรียนจะเห็นเฉพาะบทเรียนชั้นของตนเอง"
      );
    } finally {
      setBusyAction(null);
    }
  }

  // --- Subject CRUD ---
  async function handleSaveSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyAction("save-subject");
    setNotice(null);

    try {
      const isEdit = Boolean(editingSubjectId);
      const res = await fetch("/api/admin/subjects", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingSubjectId ?? undefined,
          grade_level: Number(subGrade),
          subject_type: subType,
          code: subCode.trim(),
          name: subName.trim(),
        }),
      });
      const data = (await res.json()) as {
        subject?: SubjectRecord;
        error?: string;
      };
      if (!res.ok || !data.subject) {
        showNotice("error", data.error ?? "บันทึกรายวิชาไม่สำเร็จ");
        return;
      }
      setEditingSubjectId(null);
      setSubCode("");
      setSubName("");
      showNotice(
        "success",
        `${isEdit ? "แก้ไข" : "เพิ่ม"}รายวิชา ${data.subject.code} ${data.subject.name} เรียบร้อยแล้ว`
      );
      await reloadSubjects(data.subject.id);
    } finally {
      setBusyAction(null);
    }
  }

  function handleStartEditSubject(subject: SubjectRecord) {
    setEditingSubjectId(subject.id);
    setSubGrade(String(subject.grade_level));
    setSubType(subject.subject_type);
    setSubCode(subject.code);
    setSubName(subject.name);
  }

  async function handleDeleteSubject(subject: SubjectRecord) {
    if (
      !window.confirm(
        `ต้องการลบรายวิชา ${subject.code} ${subject.name} (และบทเรียนทั้งหมดในวิชานี้) หรือไม่?`
      )
    ) {
      return;
    }
    setBusyAction(`del-sub-${subject.id}`);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/subjects?id=${encodeURIComponent(subject.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        showNotice("error", data.error ?? "ลบรายวิชาไม่สำเร็จ");
        return;
      }
      showNotice("success", `ลบรายวิชา ${subject.code} เรียบร้อยแล้ว`);
      await reloadSubjects();
    } finally {
      setBusyAction(null);
    }
  }

  // --- Indicator CRUD ---
  async function handleAddIndicator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSubjectId) return;
    setBusyAction("add-indicator");
    setNotice(null);

    try {
      const res = await fetch("/api/admin/indicators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject_id: selectedSubjectId,
          indicator_code: indCode.trim(),
          description: indDesc.trim(),
        }),
      });
      const data = (await res.json()) as {
        indicator?: ObecIndicatorRecord;
        error?: string;
      };
      if (!res.ok || !data.indicator) {
        showNotice("error", data.error ?? "เพิ่มตัวชี้วัดไม่สำเร็จ");
        return;
      }
      setIndCode("");
      setIndDesc("");
      showNotice(
        "success",
        `เพิ่มตัวชี้วัด "${data.indicator.indicator_code}" เรียบร้อยแล้ว`
      );
      await reloadSubjectDetails(selectedSubjectId);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteIndicator(ind: ObecIndicatorRecord) {
    if (!window.confirm(`ต้องการลบตัวชี้วัด "${ind.indicator_code}" หรือไม่?`)) {
      return;
    }
    setBusyAction(`del-ind-${ind.id}`);
    try {
      const res = await fetch(
        `/api/admin/indicators?id=${encodeURIComponent(ind.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        showNotice("error", data.error ?? "ลบตัวชี้วัดไม่สำเร็จ");
        return;
      }
      showNotice("success", `ลบตัวชี้วัด "${ind.indicator_code}" แล้ว`);
      await reloadSubjectDetails(selectedSubjectId);
    } finally {
      setBusyAction(null);
    }
  }

  // --- Extra Videos & Checkpoints helpers ---
  function handleAddExtraVideo() {
    if (!extraVideoTitle.trim() || !extraVideoUrl.trim()) return;
    setLessonForm((prev) => ({
      ...prev,
      extra_videos: [
        ...prev.extra_videos,
        { title: extraVideoTitle.trim(), url: extraVideoUrl.trim() },
      ],
    }));
    setExtraVideoTitle("");
    setExtraVideoUrl("");
  }

  function handleRemoveExtraVideo(index: number) {
    setLessonForm((prev) => ({
      ...prev,
      extra_videos: prev.extra_videos.filter((_, i) => i !== index),
    }));
  }

  function handleAddVisualCheckpoint() {
    const timeSec = Number(cpTimeSec);
    const choices = [cpChoice0, cpChoice1, cpChoice2, cpChoice3]
      .map((c) => c.trim())
      .filter(Boolean);

    if (!Number.isFinite(timeSec) || timeSec < 0) {
      showNotice("error", "กรุณาระบุเวลา Checkpoint เป็นตัวเลขวินาที (เช่น 60)");
      return;
    }
    if (!cpQuestion.trim() || choices.length < 2) {
      showNotice("error", "กรุณากรอกคำถามและตัวเลือกอย่างน้อย 2 ตัวเลือก");
      return;
    }
    const correctIdx = Math.min(
      choices.length - 1,
      Math.max(0, Number(cpCorrectIndex) || 0)
    );
    const expReward = Math.min(50, Math.max(1, Number(cpExpReward) || 10));

    const nextItem: VideoCheckpointItem = {
      id: `cp-${Date.now().toString(36)}`,
      time_sec: Math.floor(timeSec),
      question_latex: cpQuestion.trim(),
      choices,
      correct_index: correctIdx,
      explanation_latex: cpExplanation.trim() || undefined,
      exp_reward: expReward,
    };

    setLessonForm((prev) => {
      const updated = [...prev.checkpoints, nextItem].sort(
        (a, b) => a.time_sec - b.time_sec
      );
      return {
        ...prev,
        checkpoints: updated,
        checkpoints_raw_json: JSON.stringify(updated, null, 2),
      };
    });

    setCpQuestion("");
    setCpChoice0("");
    setCpChoice1("");
    setCpChoice2("");
    setCpChoice3("");
    setCpExplanation("");
  }

  function handleRemoveCheckpoint(id: string) {
    setLessonForm((prev) => {
      const updated = prev.checkpoints.filter((c) => c.id !== id);
      return {
        ...prev,
        checkpoints: updated,
        checkpoints_raw_json: JSON.stringify(updated, null, 2),
      };
    });
  }

  function handleApplyJsonCheckpoints() {
    try {
      const parsedJson = JSON.parse(lessonForm.checkpoints_raw_json);
      const valid = parseCheckpoints(parsedJson);
      setLessonForm((prev) => ({
        ...prev,
        checkpoints: valid,
        checkpoints_raw_json: JSON.stringify(valid, null, 2),
      }));
      showNotice(
        "success",
        `ตรวจสอบ JSON สำเร็จ พบ Interactive Checkpoint ที่สมบูรณ์ ${valid.length} จุด`
      );
    } catch {
      showNotice("error", "รูปแบบ JSON ไม่ถูกต้อง กรุณาตรวจสอบเครื่องหมายปีกกาและคำพูด");
    }
  }

  // --- Save / Delete Lesson ---
  async function handleSaveLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSubjectId) {
      showNotice("error", "กรุณาเลือกรายวิชาก่อนบันทึกบทเรียน");
      return;
    }

    let checkpointsToSave = lessonForm.checkpoints;
    if (checkpointEditorMode === "json") {
      try {
        checkpointsToSave = parseCheckpoints(
          JSON.parse(lessonForm.checkpoints_raw_json)
        );
      } catch {
        showNotice("error", "JSON ของ Checkpoints ไม่ถูกต้อง กรุณาแก้ไขก่อนบันทึก");
        return;
      }
    }

    setBusyAction("save-lesson");
    setNotice(null);

    try {
      const isEdit = Boolean(lessonForm.id);
      const res = await fetch("/api/admin/lessons", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: lessonForm.id ?? undefined,
          subject_id: selectedSubjectId,
          indicator_id: lessonForm.indicator_id || null,
          chapter_no: Number(lessonForm.chapter_no),
          title: lessonForm.title.trim(),
          youtube_url: lessonForm.youtube_url.trim() || null,
          extra_videos_json: lessonForm.extra_videos,
          checkpoints_json: checkpointsToSave,
          desmos_url: lessonForm.desmos_url.trim() || null,
          drive_pdf_url: lessonForm.drive_pdf_url.trim() || null,
          notebooklm_audio_url: lessonForm.notebooklm_audio_url.trim() || null,
          gem_tutor_url: lessonForm.gem_tutor_url.trim() || null,
          is_published: lessonForm.is_published,
        }),
      });

      const data = (await res.json()) as {
        lesson?: LessonRecord;
        error?: string;
      };
      if (!res.ok || !data.lesson) {
        showNotice("error", data.error ?? "บันทึกบทเรียนไม่สำเร็จ");
        return;
      }

      showNotice(
        "success",
        `${isEdit ? "อัปเดต" : "เพิ่ม"}บทเรียน "${data.lesson.title}" เรียบร้อยแล้ว`
      );
      await reloadSubjectDetails(selectedSubjectId);
      setLessonForm(lessonToFormState(data.lesson));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteLesson(lesson: LessonRecord) {
    if (!window.confirm(`ต้องการลบบทเรียน "${lesson.title}" หรือไม่?`)) {
      return;
    }
    setBusyAction(`del-les-${lesson.id}`);
    try {
      const res = await fetch(
        `/api/admin/lessons?id=${encodeURIComponent(lesson.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        showNotice("error", data.error ?? "ลบบทเรียนไม่สำเร็จ");
        return;
      }
      if (lessonForm.id === lesson.id) {
        setLessonForm(createEmptyLessonForm(activeLessons.length));
      }
      showNotice("success", `ลบบทเรียน "${lesson.title}" เรียบร้อยแล้ว`);
      await reloadSubjectDetails(selectedSubjectId);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAdminLogout() {
    setBusyAction("logout");
    try {
      await fetch("/api/auth/admin/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  const indicatorMap = useMemo(
    () => new Map(activeIndicators.map((i) => [i.id, i])),
    [activeIndicators]
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            Teacher Admin Panel • Sprint 2
          </span>
          <h1 className="mt-2 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            จัดการหลักสูตร ตัวชี้วัด สพฐ. และบทเรียน
          </h1>
          <p className="mt-1 text-sm text-muted">
            เข้าสู่ระบบโดย {adminName ? `${adminName} (${adminEmail})` : adminEmail}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-accent-hover cursor-pointer"
          >
            <FileJson className="h-4 w-4" aria-hidden="true" />
            Import บทเรียน &amp; ข้อสอบ (JSON)
          </button>
          <button
            type="button"
            onClick={handleAdminLogout}
            disabled={busyAction === "logout"}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted disabled:opacity-60 cursor-pointer"
          >
            {busyAction === "logout" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
            ออกจากระบบครู
          </button>
        </div>
      </div>

      <JsonBulkImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        contextLabel={
          lessonForm.id
            ? `นำเข้าเข้าบทเรียนที่กำลังแก้ไข: "${lessonForm.title}" (หรือระบุ subject_code / chapter_no ใน JSON)`
            : "สร้าง/อัปเดตบทเรียน 3 เลเวล, Checkpoints และคลังข้อสอบในคลิกเดียว"
        }
        targetLessonId={lessonForm.id}
        targetSubjectId={selectedSubjectId || null}
        onImported={async (summaryText) => {
          showNotice("success", summaryText);
          if (selectedSubjectId) {
            await reloadSubjectDetails(selectedSubjectId);
          }
        }}
      />

      <AdminSubNav />

      {/* Cross-Grade Library Master Switch */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Globe className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-heading text-base font-semibold text-foreground">
              สวิตช์คลังทบทวนข้ามระดับชั้น (Cross-Grade Library ม.1–ม.6)
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              เมื่อเปิด นักเรียนจะสามารถเข้าแท็บ{" "}
              <code className="rounded bg-surface-muted px-1 py-0.5 text-xs font-mono text-foreground">
                /library
              </code>{" "}
              เพื่อดูวิดีโอ ชีทสรุป และกราฟข้ามชั้นได้โดยไม่นับคะแนนเข้า ปพ.5
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={crossGradeEnabled}
          disabled={!settingsLoaded || busyAction === "toggle-library"}
          onClick={handleToggleCrossGrade}
          className={`inline-flex items-center gap-3 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
            crossGradeEnabled
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
              : "border-border bg-surface-muted text-muted"
          }`}
        >
          <span
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              crossGradeEnabled ? "bg-emerald-500" : "bg-slate-400 dark:bg-slate-600"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                crossGradeEnabled ? "translate-x-4" : "translate-x-0.5"
              }`}
            />
          </span>
          <span>
            {busyAction === "toggle-library"
              ? "กำลังบันทึก..."
              : crossGradeEnabled
                ? "เปิดใช้งานอยู่"
                : "ปิดใช้งานชั่วคราว"}
          </span>
        </button>
      </section>

      {notice ? (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
            notice.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{notice.text}</span>
        </div>
      ) : null}

      {/* Section 1 & 2: Subjects + OBEC Indicators */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Subjects */}
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
              <BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />
              1. รายวิชา ม.1–ม.6
            </h2>

            <div className="flex flex-wrap gap-1">
              {["all", "1", "2", "3", "4", "5", "6"].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradeFilter(g)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    gradeFilter === g
                      ? "bg-accent text-white"
                      : "bg-surface-muted text-muted hover:text-foreground"
                  }`}
                >
                  {g === "all" ? "ทั้งหมด" : `ม.${g}`}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSaveSubject}
            className="mt-4 grid gap-2.5 rounded-xl border border-border bg-background p-3.5 sm:grid-cols-12"
          >
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-muted">
                ชั้น
              </label>
              <select
                value={subGrade}
                onChange={(e) => setSubGrade(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface px-2.5 py-2 text-sm text-foreground"
              >
                {[1, 2, 3, 4, 5, 6].map((g) => (
                  <option key={g} value={String(g)}>
                    ม.{g}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-muted">
                ประเภทวิชา
              </label>
              <select
                value={subType}
                onChange={(e) => setSubType(e.target.value as SubjectType)}
                className="w-full rounded-lg border border-border bg-surface px-2.5 py-2 text-sm text-foreground"
              >
                <option value="basic">พื้นฐาน</option>
                <option value="additional">เพิ่มเติม</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-muted">
                รหัสวิชา
              </label>
              <input
                type="text"
                required
                value={subCode}
                onChange={(e) => setSubCode(e.target.value)}
                placeholder="ค22102"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="mb-1 block text-xs font-medium text-muted">
                ชื่อรายวิชา
              </label>
              <input
                type="text"
                required
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="คณิตศาสตร์พื้นฐาน ม.2 เล่ม 2"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div className="flex items-center justify-end gap-2 sm:col-span-12">
              {editingSubjectId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSubjectId(null);
                    setSubCode("");
                    setSubName("");
                  }}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground cursor-pointer"
                >
                  ยกเลิกแก้ไข
                </button>
              ) : null}
              <button
                type="submit"
                disabled={busyAction === "save-subject"}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
              >
                {busyAction === "save-subject" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                {editingSubjectId ? "บันทึกการแก้ไขรายวิชา" : "เพิ่มรายวิชา"}
              </button>
            </div>
          </form>

          <div className="mt-4 space-y-2 max-h-72 overflow-y-auto pr-1">
            {!subjectsLoaded ? (
              <p className="text-sm text-muted">กำลังโหลดรายวิชา...</p>
            ) : filteredSubjects.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted">
                ยังไม่มีรายวิชาในตัวกรองนี้ (สามารถรัน{" "}
                <code>supabase/seed_m2_m6_term2.sql</code> หรือเพิ่มใหม่ด้านบนได้)
              </p>
            ) : (
              filteredSubjects.map((subject) => {
                const isSelected = subject.id === selectedSubjectId;
                return (
                  <div
                    key={subject.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 transition-colors ${
                      isSelected
                        ? "border-accent bg-accent-soft/60"
                        : "border-border bg-background hover:bg-surface-muted"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubjectId(subject.id);
                        setLessonForm(createEmptyLessonForm(1));
                      }}
                      className="flex flex-1 flex-wrap items-center gap-2 text-left cursor-pointer"
                    >
                      <span className="rounded-md bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent">
                        ม.{subject.grade_level}
                      </span>
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {subject.code}
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        {subject.name}
                      </span>
                      <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-muted">
                        {formatSubjectType(subject.subject_type)}
                      </span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStartEditSubject(subject)}
                        title="แก้ไขรายวิชา"
                        className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-accent cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubject(subject)}
                        disabled={busyAction === `del-sub-${subject.id}`}
                        title="ลบรายวิชา"
                        className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* OBEC Indicators */}
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-5">
          <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
            <Tag className="h-5 w-5 text-accent" aria-hidden="true" />
            2. ตัวชี้วัด สพฐ.{" "}
            {selectedSubject ? `(${selectedSubject.code})` : ""}
          </h2>

          <form onSubmit={handleAddIndicator} className="mt-4 space-y-2.5">
            <input
              type="text"
              required
              disabled={!selectedSubjectId}
              value={indCode}
              onChange={(e) => setIndCode(e.target.value)}
              placeholder="รหัสตัวชี้วัด เช่น ค 1.2 ม.2/2"
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground disabled:opacity-50"
            />
            <textarea
              rows={2}
              disabled={!selectedSubjectId}
              value={indDesc}
              onChange={(e) => setIndDesc(e.target.value)}
              placeholder="คำอธิบายตัวชี้วัด / ผลการเรียนรู้..."
              className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!selectedSubjectId || busyAction === "add-indicator"}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
            >
              {busyAction === "add-indicator" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              เพิ่มตัวชี้วัดในรายวิชานี้
            </button>
          </form>

          <div className="mt-4 space-y-2 max-h-60 overflow-y-auto pr-1">
            {loadingDetails ? (
              <p className="text-sm text-muted">กำลังโหลดตัวชี้วัด...</p>
            ) : activeIndicators.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted">
                ยังไม่มีตัวชี้วัด สพฐ. ในรายวิชานี้
              </p>
            ) : (
              activeIndicators.map((ind) => (
                <div
                  key={ind.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-border bg-background p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-accent">
                      {ind.indicator_code}
                    </p>
                    {ind.description ? (
                      <p className="mt-0.5 leading-relaxed text-muted">
                        {ind.description}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteIndicator(ind)}
                    disabled={busyAction === `del-ind-${ind.id}`}
                    className="rounded-lg p-1 text-muted hover:bg-red-500/10 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Section 3: Lessons List + Rich Editor */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Lessons list */}
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
              <PlaySquare className="h-5 w-5 text-accent" aria-hidden="true" />
              3. บทเรียน ({activeLessons.length})
            </h2>
            <button
              type="button"
              disabled={!selectedSubjectId}
              onClick={() =>
                setLessonForm(createEmptyLessonForm(activeLessons.length + 1))
              }
              className="inline-flex items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1.5 text-xs font-semibold text-accent hover:bg-accent/20 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              บทใหม่
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {loadingDetails ? (
              <p className="text-sm text-muted">กำลังโหลดบทเรียน...</p>
            ) : !selectedSubjectId ? (
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted">
                กรุณาเลือกรายวิชาด้านบนก่อน
              </p>
            ) : activeLessons.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted">
                ยังไม่มีบทเรียนในรายวิชานี้ กรุณากรอกฟอร์มด้านขวาเพื่อเพิ่มบทเรียนแรก
              </p>
            ) : (
              activeLessons.map((lesson) => {
                const isSelected = lessonForm.id === lesson.id;
                const ind = lesson.indicator_id
                  ? indicatorMap.get(lesson.indicator_id)
                  : null;
                const cpCount = parseCheckpoints(lesson.checkpoints_json).length;

                return (
                  <div
                    key={lesson.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      isSelected
                        ? "border-accent bg-accent-soft/60"
                        : "border-border bg-background hover:bg-surface-muted"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setLessonForm(lessonToFormState(lesson))}
                        className="flex-1 text-left cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded bg-surface-muted px-1.5 py-0.5 font-semibold text-foreground">
                            บทที่ {lesson.chapter_no}
                          </span>
                          {ind ? (
                            <span className="rounded bg-accent/15 px-1.5 py-0.5 font-medium text-accent">
                              {ind.indicator_code}
                            </span>
                          ) : null}
                          {!lesson.is_published ? (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-700 dark:text-amber-300">
                              ซ่อนอยู่
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1.5 text-sm font-semibold text-foreground">
                          {lesson.title}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {lesson.youtube_url ? "มีคลิป YouTube" : "ยังไม่ใส่คลิป"} •{" "}
                          {cpCount} Checkpoints
                        </p>
                      </button>

                      <div className="flex flex-col gap-1">
                        <Link
                          href={`/lessons/${lesson.id}`}
                          title="เปิดดูหน้าบทเรียนจริง"
                          className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-accent"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDeleteLesson(lesson)}
                          disabled={busyAction === `del-les-${lesson.id}`}
                          title="ลบบทเรียน"
                          className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Lesson Editor Form */}
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-lg font-semibold text-foreground">
              {lessonForm.id ? "แก้ไขบทเรียนและสื่อการสอน" : "เพิ่มบทเรียนใหม่"}
            </h2>
            {lessonForm.id ? (
              <Link
                href={`/lessons/${lessonForm.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-accent hover:bg-surface-muted"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                พรีวิวหน้าเรียน (/lessons/{lessonForm.id.slice(0, 8)}...)
              </Link>
            ) : null}
          </div>

          <form onSubmit={handleSaveLesson} className="mt-4 space-y-5">
            {/* Basic info */}
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-muted">
                  บทที่
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={lessonForm.chapter_no}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, chapter_no: e.target.value }))
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="mb-1 block text-xs font-medium text-muted">
                  ชื่อบทเรียน
                </label>
                <input
                  type="text"
                  required
                  value={lessonForm.title}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="เช่น บทที่ 5 การแยกตัวประกอบของพหุนามดีกรีสอง"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-medium text-muted">
                  ผูกตัวชี้วัด สพฐ.
                </label>
                <select
                  value={lessonForm.indicator_id}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, indicator_id: e.target.value }))
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="">-- ยังไม่ระบุตัวชี้วัด --</option>
                  {activeIndicators.map((ind) => (
                    <option key={ind.id} value={ind.id}>
                      {ind.indicator_code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Media URLs */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted">
                  <Video className="h-3.5 w-3.5 text-red-500" />
                  ลิงก์วิดีโอ YouTube หลัก (Unlisted)
                </label>
                <input
                  type="url"
                  value={lessonForm.youtube_url}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, youtube_url: e.target.value }))
                  }
                  placeholder="https://www.youtube.com/watch?v=... หรือ https://youtu.be/..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted">
                  <Compass className="h-3.5 w-3.5 text-emerald-500" />
                  ลิงก์กราฟโต้ตอบ Desmos / GeoGebra
                </label>
                <input
                  type="url"
                  value={lessonForm.desmos_url}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, desmos_url: e.target.value }))
                  }
                  placeholder="https://www.desmos.com/calculator/..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted">
                  <FileText className="h-3.5 w-3.5 text-sky-500" />
                  ลิงก์ชีทสรุป PDF / สไลด์ (Google Drive)
                </label>
                <input
                  type="url"
                  value={lessonForm.drive_pdf_url}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, drive_pdf_url: e.target.value }))
                  }
                  placeholder="https://drive.google.com/file/d/..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted">
                  <Headphones className="h-3.5 w-3.5 text-purple-500" />
                  ลิงก์พอดแคสต์เสียงสรุป (NotebookLM Audio)
                </label>
                <input
                  type="url"
                  value={lessonForm.notebooklm_audio_url}
                  onChange={(e) =>
                    setLessonForm((p) => ({
                      ...p,
                      notebooklm_audio_url: e.target.value,
                    }))
                  }
                  placeholder="ลิงก์ไฟล์ .mp3/.wav หรือ Google Drive / NotebookLM"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted">
                  <Bot className="h-3.5 w-3.5 text-amber-500" />
                  ลิงก์ติวเตอร์ AI ประจำบท (Gemini Gem)
                </label>
                <input
                  type="url"
                  value={lessonForm.gem_tutor_url}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, gem_tutor_url: e.target.value }))
                  }
                  placeholder="https://gemini.google.com/gem/..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>
            </div>

            {/* Extra Videos Builder */}
            <div className="rounded-xl border border-border bg-background p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                คลิปวิดีโอเสริมที่เกี่ยวข้อง ({lessonForm.extra_videos.length})
              </p>

              <div className="mt-2.5 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={extraVideoTitle}
                  onChange={(e) => setExtraVideoTitle(e.target.value)}
                  placeholder="ชื่อคลิปเสริม เช่น เฉลยแบบฝึกหัดข้อ 1-5"
                  className="min-w-44 flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
                />
                <input
                  type="url"
                  value={extraVideoUrl}
                  onChange={(e) => setExtraVideoUrl(e.target.value)}
                  placeholder="https://youtu.be/..."
                  className="min-w-48 flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
                />
                <button
                  type="button"
                  onClick={handleAddExtraVideo}
                  className="inline-flex items-center gap-1 rounded-lg bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-border cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  เพิ่มคลิปเสริม
                </button>
              </div>

              {lessonForm.extra_videos.length > 0 ? (
                <ul className="mt-3 space-y-1.5">
                  {lessonForm.extra_videos.map((v, idx) => (
                    <li
                      key={`${v.url}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs"
                    >
                      <span className="truncate font-medium text-foreground">
                        {v.title}{" "}
                        <span className="font-mono text-muted">({v.url})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveExtraVideo(idx)}
                        className="text-muted hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            {/* Interactive Video Checkpoints Builder + JSON */}
            <div className="rounded-xl border border-border bg-background p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                  <ListChecks className="h-4 w-4 text-accent" />
                  Interactive Video Checkpoints ({lessonForm.checkpoints.length} จุด)
                </p>
                <div className="flex items-center gap-1 rounded-lg bg-surface-muted p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setCheckpointEditorMode("visual")}
                    className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      checkpointEditorMode === "visual"
                        ? "bg-surface text-foreground shadow-xs"
                        : "text-muted"
                    }`}
                  >
                    ฟอร์มกรอกง่าย
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLessonForm((p) => ({
                        ...p,
                        checkpoints_raw_json: JSON.stringify(
                          p.checkpoints,
                          null,
                          2
                        ),
                      }));
                      setCheckpointEditorMode("json");
                    }}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      checkpointEditorMode === "json"
                        ? "bg-surface text-foreground shadow-xs"
                        : "text-muted"
                    }`}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    แก้ไข JSON
                  </button>
                </div>
              </div>

              {checkpointEditorMode === "visual" ? (
                <div className="mt-3 space-y-3">
                  <div className="grid gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] text-muted">
                        หยุดคลิปที่วินาที (sec)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={cpTimeSec}
                        onChange={(e) => setCpTimeSec(e.target.value)}
                        className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] text-muted">
                        ข้อที่ถูกต้อง
                      </label>
                      <select
                        value={cpCorrectIndex}
                        onChange={(e) => setCpCorrectIndex(e.target.value)}
                        className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground"
                      >
                        <option value="0">ตัวเลือกที่ 1 (ก)</option>
                        <option value="1">ตัวเลือกที่ 2 (ข)</option>
                        <option value="2">ตัวเลือกที่ 3 (ค)</option>
                        <option value="3">ตัวเลือกที่ 4 (ง)</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] text-muted">
                        รางวัล EXP (1–50)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={cpExpReward}
                        onChange={(e) => setCpExpReward(e.target.value)}
                        className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground"
                      />
                    </div>
                    <div className="flex items-end sm:col-span-3">
                      <button
                        type="button"
                        onClick={handleAddVisualCheckpoint}
                        className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        เพิ่ม Checkpoint
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={cpQuestion}
                    onChange={(e) => setCpQuestion(e.target.value)}
                    placeholder="คำถามเช็กความเข้าใจ (รองรับ KaTeX เช่น จงหาค่า $x$ จาก $2x + 4 = 10$)"
                    className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
                  />

                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={cpChoice0}
                      onChange={(e) => setCpChoice0(e.target.value)}
                      placeholder="ตัวเลือก 1 (ก) เช่น $x = 2$"
                      className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
                    />
                    <input
                      type="text"
                      value={cpChoice1}
                      onChange={(e) => setCpChoice1(e.target.value)}
                      placeholder="ตัวเลือก 2 (ข) เช่น $x = 3$"
                      className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
                    />
                    <input
                      type="text"
                      value={cpChoice2}
                      onChange={(e) => setCpChoice2(e.target.value)}
                      placeholder="ตัวเลือก 3 (ค)"
                      className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
                    />
                    <input
                      type="text"
                      value={cpChoice3}
                      onChange={(e) => setCpChoice3(e.target.value)}
                      placeholder="ตัวเลือก 4 (ง)"
                      className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
                    />
                  </div>

                  <input
                    type="text"
                    value={cpExplanation}
                    onChange={(e) => setCpExplanation(e.target.value)}
                    placeholder="คำอธิบายสั้น ๆ หลังตอบถูก (ไม่บังคับ)"
                    className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
                  />

                  {lessonForm.checkpoints.length > 0 ? (
                    <ul className="space-y-1.5 pt-1">
                      {lessonForm.checkpoints.map((cp) => (
                        <li
                          key={cp.id}
                          className="flex items-start justify-between gap-2 rounded-lg border border-border bg-surface p-2.5 text-xs"
                        >
                          <div>
                            <span className="rounded bg-accent-soft px-1.5 py-0.5 font-mono font-semibold text-accent">
                              {formatSeconds(cp.time_sec)} ({cp.time_sec}s)
                            </span>
                            <span className="ml-2 rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                              +{cp.exp_reward} EXP
                            </span>
                            <p className="mt-1 font-medium text-foreground">
                              {cp.question_latex}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveCheckpoint(cp.id)}
                            className="text-muted hover:text-red-500 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : (
                <div className="mt-3 space-y-2">
                  <textarea
                    rows={8}
                    spellCheck={false}
                    value={lessonForm.checkpoints_raw_json}
                    onChange={(e) =>
                      setLessonForm((p) => ({
                        ...p,
                        checkpoints_raw_json: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-border bg-surface p-3 font-mono text-xs text-foreground"
                  />
                  <button
                    type="button"
                    onClick={handleApplyJsonCheckpoints}
                    className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:border-accent hover:text-accent cursor-pointer"
                  >
                    ตรวจสอบและซิงก์ JSON
                  </button>
                </div>
              )}
            </div>

            {/* Publish toggle + Save */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={lessonForm.is_published}
                  onChange={(e) =>
                    setLessonForm((p) => ({
                      ...p,
                      is_published: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-border accent-accent"
                />
                เผยแพร่บทเรียนให้นักเรียนเห็น
              </label>

              <button
                type="submit"
                disabled={!selectedSubjectId || busyAction === "save-lesson"}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
              >
                {busyAction === "save-lesson" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {lessonForm.id ? "บันทึกการแก้ไขบทเรียน" : "สร้างบทเรียนนี้"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
