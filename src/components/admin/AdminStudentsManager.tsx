"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  School,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";

import { AdminSubNav } from "./AdminSubNav";

interface AcademicTerm {
  id: string;
  year: number;
  semester: number;
  is_active: boolean;
  created_at: string;
}

interface Classroom {
  id: string;
  term_id: string;
  grade_level: number;
  room_number: string;
  student_count: number;
  created_at: string;
}

interface StudentRow {
  id: string;
  student_code: string;
  full_name: string;
  nickname: string | null;
  exp_points: number;
  has_active_session: boolean;
  last_login_at: string | null;
  created_at: string;
}

interface ParsedExcelStudent {
  student_code: string;
  full_name: string;
  nickname: string;
}

interface AdminStudentsManagerProps {
  adminEmail: string;
  adminName: string | null;
}

const CODE_HEADER_CANDIDATES = [
  "รหัสนักเรียน",
  "เลขประจำตัว",
  "รหัสประจำตัว",
  "รหัส",
  "student_code",
  "studentcode",
  "student_id",
  "code",
  "id",
];

const NAME_HEADER_CANDIDATES = [
  "ชื่อ-นามสกุล",
  "ชื่อ - นามสกุล",
  "ชื่อ-สกุล",
  "ชื่อ - สกุล",
  "ชื่อสกุล",
  "ชื่อเต็ม",
  "ชื่อ",
  "full_name",
  "fullname",
  "name",
];

const NICKNAME_HEADER_CANDIDATES = ["ชื่อเล่น", "nickname", "nick"];

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "").replace(/[_\-]/g, "");
}

function findHeaderKey(
  headers: string[],
  candidates: string[]
): string | null {
  const normalizedCandidates = candidates.map(normalizeHeader);
  for (const header of headers) {
    const norm = normalizeHeader(header);
    if (normalizedCandidates.includes(norm)) {
      return header;
    }
  }
  for (const header of headers) {
    const norm = normalizeHeader(header);
    if (normalizedCandidates.some((c) => norm.includes(c))) {
      return header;
    }
  }
  return null;
}

export function AdminStudentsManager({
  adminEmail,
  adminName,
}: AdminStudentsManagerProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [selectedTermId, setSelectedTermId] = useState<string>("");

  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>("");

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  // Form states
  const [newTermYear, setNewTermYear] = useState("2569");
  const [newTermSemester, setNewTermSemester] = useState("2");
  const [newTermActive, setNewTermActive] = useState(true);

  const [newGradeLevel, setNewGradeLevel] = useState("2");
  const [newRoomNumber, setNewRoomNumber] = useState("1");

  const [defaultPin, setDefaultPin] = useState("1234");
  const [singleCode, setSingleCode] = useState("");
  const [singleName, setSingleName] = useState("");
  const [singleNickname, setSingleNickname] = useState("");

  // Excel import states
  const [excelFileName, setExcelFileName] = useState<string | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedExcelStudent[]>([]);

  // Loading & notification states
  const [termsLoaded, setTermsLoaded] = useState(false);
  const [loadedTermId, setLoadedTermId] = useState<string | null>(null);
  const [loadedClassroomId, setLoadedClassroomId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadingTerms = !termsLoaded;
  const loadingClassrooms =
    Boolean(selectedTermId) && loadedTermId !== selectedTermId;
  const loadingStudents =
    Boolean(selectedClassroomId) && loadedClassroomId !== selectedClassroomId;

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
  }, []);

  const fetchTerms = useCallback(
    async (preferredTermId?: string) => {
      try {
        const res = await fetch("/api/admin/terms", { cache: "no-store" });
        const data = (await res.json()) as {
          terms?: AcademicTerm[];
          error?: string;
        };
        if (!res.ok) {
          showNotice("error", data.error ?? "โหลดข้อมูลปีการศึกษาไม่สำเร็จ");
          return;
        }
        const list = data.terms ?? [];
        setTerms(list);

        if (list.length > 0) {
          setSelectedTermId((prev) => {
            if (preferredTermId && list.some((t) => t.id === preferredTermId)) {
              return preferredTermId;
            }
            if (prev && list.some((t) => t.id === prev)) {
              return prev;
            }
            const active = list.find((t) => t.is_active);
            return active ? active.id : list[0].id;
          });
        } else {
          setSelectedTermId("");
        }
      } catch {
        showNotice("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อดึงปีการศึกษาได้");
      } finally {
        setTermsLoaded(true);
      }
    },
    [showNotice]
  );

  const fetchClassrooms = useCallback(
    async (termId: string, preferredClassroomId?: string) => {
      if (!termId) return;
      try {
        const res = await fetch(
          `/api/admin/classrooms?term_id=${encodeURIComponent(termId)}`,
          { cache: "no-store" }
        );
        const data = (await res.json()) as {
          classrooms?: Classroom[];
          error?: string;
        };
        if (!res.ok) {
          showNotice("error", data.error ?? "โหลดข้อมูลห้องเรียนไม่สำเร็จ");
          return;
        }
        const list = data.classrooms ?? [];
        setClassrooms(list);

        if (list.length > 0) {
          setSelectedClassroomId((prev) => {
            if (
              preferredClassroomId &&
              list.some((c) => c.id === preferredClassroomId)
            ) {
              return preferredClassroomId;
            }
            if (prev && list.some((c) => c.id === prev)) {
              return prev;
            }
            return list[0].id;
          });
        } else {
          setSelectedClassroomId("");
        }
      } catch {
        showNotice("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อดึงห้องเรียนได้");
      } finally {
        setLoadedTermId(termId);
      }
    },
    [showNotice]
  );

  const fetchStudents = useCallback(
    async (classroomId: string) => {
      if (!classroomId) return;
      try {
        const res = await fetch(
          `/api/admin/students?classroom_id=${encodeURIComponent(classroomId)}`,
          { cache: "no-store" }
        );
        const data = (await res.json()) as {
          students?: StudentRow[];
          error?: string;
        };
        if (!res.ok) {
          showNotice("error", data.error ?? "โหลดรายชื่อนักเรียนไม่สำเร็จ");
          return;
        }
        setStudents(data.students ?? []);
      } catch {
        showNotice("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อดึงรายชื่อนักเรียนได้");
      } finally {
        setLoadedClassroomId(classroomId);
      }
    },
    [showNotice]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/admin/terms", { cache: "no-store" })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        const payload = data as { terms?: AcademicTerm[]; error?: string };
        if (!ok) {
          showNotice("error", payload.error ?? "โหลดข้อมูลปีการศึกษาไม่สำเร็จ");
          return;
        }
        const list = payload.terms ?? [];
        setTerms(list);
        if (list.length > 0) {
          const activeTerm = list.find((t) => t.is_active);
          setSelectedTermId(activeTerm ? activeTerm.id : list[0].id);
        }
      })
      .catch(() => {
        if (active) {
          showNotice("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อดึงปีการศึกษาได้");
        }
      })
      .finally(() => {
        if (active) setTermsLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [showNotice]);

  useEffect(() => {
    if (!selectedTermId) return;
    let active = true;

    fetch(
      `/api/admin/classrooms?term_id=${encodeURIComponent(selectedTermId)}`,
      { cache: "no-store" }
    )
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        const payload = data as { classrooms?: Classroom[]; error?: string };
        if (!ok) {
          showNotice("error", payload.error ?? "โหลดข้อมูลห้องเรียนไม่สำเร็จ");
          return;
        }
        const list = payload.classrooms ?? [];
        setClassrooms(list);
        setSelectedClassroomId((prev) =>
          prev && list.some((c) => c.id === prev) ? prev : list[0]?.id ?? ""
        );
      })
      .catch(() => {
        if (active) {
          showNotice("error", "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อดึงห้องเรียนได้");
        }
      })
      .finally(() => {
        if (active) setLoadedTermId(selectedTermId);
      });

    return () => {
      active = false;
    };
  }, [selectedTermId, showNotice]);

  useEffect(() => {
    if (!selectedClassroomId) return;
    let active = true;

    fetch(
      `/api/admin/students?classroom_id=${encodeURIComponent(selectedClassroomId)}`,
      { cache: "no-store" }
    )
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        const payload = data as { students?: StudentRow[]; error?: string };
        if (!ok) {
          showNotice("error", payload.error ?? "โหลดรายชื่อนักเรียนไม่สำเร็จ");
          return;
        }
        setStudents(payload.students ?? []);
      })
      .catch(() => {
        if (active) {
          showNotice(
            "error",
            "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อดึงรายชื่อนักเรียนได้"
          );
        }
      })
      .finally(() => {
        if (active) setLoadedClassroomId(selectedClassroomId);
      });

    return () => {
      active = false;
    };
  }, [selectedClassroomId, showNotice]);

  const activeClassrooms = useMemo(
    () => (selectedTermId ? classrooms : []),
    [selectedTermId, classrooms]
  );

  const activeStudents = useMemo(
    () => (selectedClassroomId ? students : []),
    [selectedClassroomId, students]
  );

  const selectedTerm = useMemo(
    () => terms.find((t) => t.id === selectedTermId) ?? null,
    [terms, selectedTermId]
  );

  const selectedClassroom = useMemo(
    () => activeClassrooms.find((c) => c.id === selectedClassroomId) ?? null,
    [activeClassrooms, selectedClassroomId]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeStudents;
    return activeStudents.filter(
      (s) =>
        s.student_code.toLowerCase().includes(q) ||
        s.full_name.toLowerCase().includes(q) ||
        (s.nickname ?? "").toLowerCase().includes(q)
    );
  }, [activeStudents, searchQuery]);

  // --- Handlers: Academic Terms ---
  async function handleCreateTerm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyAction("create-term");
    setNotice(null);
    try {
      const res = await fetch("/api/admin/terms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          year: Number(newTermYear),
          semester: Number(newTermSemester),
          is_active: newTermActive,
        }),
      });
      const data = (await res.json()) as { term?: AcademicTerm; error?: string };
      if (!res.ok || !data.term) {
        showNotice("error", data.error ?? "สร้างปีการศึกษาไม่สำเร็จ");
        return;
      }
      showNotice(
        "success",
        `สร้างภาคเรียนที่ ${data.term.semester}/${data.term.year} เรียบร้อยแล้ว`
      );
      await fetchTerms(data.term.id);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSetActiveTerm(termId: string) {
    setBusyAction(`activate-${termId}`);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/terms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: termId }),
      });
      const data = (await res.json()) as { term?: AcademicTerm; error?: string };
      if (!res.ok || !data.term) {
        showNotice("error", data.error ?? "ตั้งค่าภาคเรียนปัจจุบันไม่สำเร็จ");
        return;
      }
      showNotice(
        "success",
        `ตั้งภาคเรียนที่ ${data.term.semester}/${data.term.year} เป็นภาคเรียนปัจจุบันแล้ว`
      );
      await fetchTerms(termId);
    } finally {
      setBusyAction(null);
    }
  }

  // --- Handlers: Classrooms ---
  async function handleCreateClassroom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTermId) {
      showNotice("error", "กรุณาสร้างหรือเลือกปีการศึกษา/ภาคเรียนก่อน");
      return;
    }
    setBusyAction("create-classroom");
    setNotice(null);
    try {
      const res = await fetch("/api/admin/classrooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          term_id: selectedTermId,
          grade_level: Number(newGradeLevel),
          room_number: newRoomNumber.trim(),
        }),
      });
      const data = (await res.json()) as {
        classroom?: Classroom;
        error?: string;
      };
      if (!res.ok || !data.classroom) {
        showNotice("error", data.error ?? "สร้างห้องเรียนไม่สำเร็จ");
        return;
      }
      showNotice(
        "success",
        `สร้างห้องเรียน ม.${data.classroom.grade_level}/${data.classroom.room_number} เรียบร้อยแล้ว`
      );
      await fetchClassrooms(selectedTermId, data.classroom.id);
    } finally {
      setBusyAction(null);
    }
  }

  // --- Handlers: Excel Template & Parsing (SheetJS) ---
  function handleDownloadTemplate() {
    const sampleRows = [
      { รหัสนักเรียน: "69001", "ชื่อ-นามสกุล": "เด็กชายกิตติพงศ์ ใจดี", ชื่อเล่น: "กิต" },
      { รหัสนักเรียน: "69002", "ชื่อ-นามสกุล": "เด็กหญิงพิมพ์ชนก รักเรียน", ชื่อเล่น: "พิมพ์" },
      { รหัสนักเรียน: "69003", "ชื่อ-นามสกุล": "เด็กชายธนกร สุขสันต์", ชื่อเล่น: "กร" },
    ];
    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    worksheet["!cols"] = [{ wch: 16 }, { wch: 30 }, { wch: 14 }];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "รายชื่อนักเรียน");
    XLSX.writeFile(workbook, "template-students-krulaila.xlsx");
  }

  async function handleExcelFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setNotice(null);
    setExcelFileName(file.name);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        showNotice("error", "ไม่พบชีตข้อมูลในไฟล์ Excel นี้");
        setParsedRows([]);
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        sheet,
        { defval: "" }
      );

      if (rawObjects.length === 0) {
        showNotice("error", "ไม่พบแถวข้อมูลนักเรียนในไฟล์ Excel");
        setParsedRows([]);
        return;
      }

      const headers = Object.keys(rawObjects[0]);
      const codeKey = findHeaderKey(headers, CODE_HEADER_CANDIDATES) ?? headers[0];
      const nameKey =
        findHeaderKey(headers, NAME_HEADER_CANDIDATES) ?? headers[1] ?? headers[0];
      const nicknameKey = findHeaderKey(headers, NICKNAME_HEADER_CANDIDATES);

      const parsed: ParsedExcelStudent[] = [];
      for (const row of rawObjects) {
        const studentCode = String(row[codeKey] ?? "").trim();
        const fullName = String(row[nameKey] ?? "").trim();
        const nickname = nicknameKey ? String(row[nicknameKey] ?? "").trim() : "";

        if (!studentCode || !fullName) continue;
        parsed.push({
          student_code: studentCode,
          full_name: fullName,
          nickname,
        });
      }

      if (parsed.length === 0) {
        showNotice(
          "error",
          "ไม่พบรายชื่อที่อ่านได้ กรุณาตรวจสอบว่าไฟล์มีคอลัมน์ รหัสนักเรียน และ ชื่อ-นามสกุล"
        );
        setParsedRows([]);
        return;
      }

      setParsedRows(parsed);
      showNotice(
        "success",
        `อ่านไฟล์ "${file.name}" สำเร็จ พบรายชื่อนักเรียน ${parsed.length} คน (ตรวจสอบและกดปุ่มนำเข้าได้เลย)`
      );
    } catch {
      showNotice("error", "ไม่สามารถอ่านไฟล์ Excel ได้ กรุณาใช้ไฟล์ .xlsx หรือ .xls");
      setParsedRows([]);
    }
  }

  async function handleConfirmExcelImport() {
    if (!selectedClassroomId) {
      showNotice("error", "กรุณาเลือกห้องเรียนปลายทางก่อนนำเข้า");
      return;
    }
    if (parsedRows.length === 0) {
      showNotice("error", "ยังไม่มีรายชื่อนักเรียนที่จะนำเข้า");
      return;
    }

    setBusyAction("import-excel");
    setNotice(null);
    try {
      const res = await fetch("/api/admin/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroom_id: selectedClassroomId,
          default_pin: defaultPin.trim(),
          students: parsedRows,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        importedCount?: number;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        showNotice("error", data.error ?? "นำเข้ารายชื่อนักเรียนไม่สำเร็จ");
        return;
      }

      showNotice(
        "success",
        `นำเข้ารายชื่อนักเรียน ${data.importedCount ?? parsedRows.length} คน พร้อมตั้ง PIN เริ่มต้น "${defaultPin.trim()}" เรียบร้อยแล้ว`
      );
      setParsedRows([]);
      setExcelFileName(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      await Promise.all([
        fetchStudents(selectedClassroomId),
        fetchClassrooms(selectedTermId, selectedClassroomId),
      ]);
    } finally {
      setBusyAction(null);
    }
  }

  // --- Handlers: Add Single Student ---
  async function handleAddSingleStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedClassroomId) {
      showNotice("error", "กรุณาเลือกห้องเรียนก่อนเพิ่มนักเรียน");
      return;
    }
    setBusyAction("add-student");
    setNotice(null);
    try {
      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroom_id: selectedClassroomId,
          student_code: singleCode.trim(),
          full_name: singleName.trim(),
          nickname: singleNickname.trim() || undefined,
          pin: defaultPin.trim(),
        }),
      });
      const data = (await res.json()) as { student?: StudentRow; error?: string };
      if (!res.ok || !data.student) {
        showNotice("error", data.error ?? "เพิ่มนักเรียนไม่สำเร็จ");
        return;
      }
      setSingleCode("");
      setSingleName("");
      setSingleNickname("");
      showNotice(
        "success",
        `เพิ่มนักเรียน ${data.student.full_name} (PIN: ${defaultPin.trim()}) เรียบร้อยแล้ว`
      );
      await Promise.all([
        fetchStudents(selectedClassroomId),
        fetchClassrooms(selectedTermId, selectedClassroomId),
      ]);
    } finally {
      setBusyAction(null);
    }
  }

  // --- Handlers: One-Click PIN Reset (Single / Whole Classroom) ---
  async function handleResetStudentPin(student: StudentRow) {
    setBusyAction(`reset-${student.id}`);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/students/reset-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: student.id,
          new_pin: defaultPin.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        showNotice("error", data.error ?? "รีเซ็ต PIN ไม่สำเร็จ");
        return;
      }
      showNotice(
        "success",
        `รีเซ็ต PIN ของ ${student.full_name} (${student.student_code}) เป็น "${defaultPin.trim()}" และเคลียร์เซสชันเก่าเรียบร้อยแล้ว`
      );
      await fetchStudents(selectedClassroomId);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleResetClassroomPin() {
    if (!selectedClassroom) return;
    const confirmed = window.confirm(
      `ยืนยันการรีเซ็ต PIN นักเรียนทั้งหมดในห้อง ม.${selectedClassroom.grade_level}/${selectedClassroom.room_number} (${students.length} คน) เป็น "${defaultPin.trim()}" หรือไม่?\n(เซสชันที่ล็อกอินค้างอยู่ทั้งหมดจะถูกเคลียร์)`
    );
    if (!confirmed) return;

    setBusyAction("reset-room");
    setNotice(null);
    try {
      const res = await fetch("/api/admin/students/reset-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroom_id: selectedClassroom.id,
          new_pin: defaultPin.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        updatedCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showNotice("error", data.error ?? "รีเซ็ต PIN ทั้งห้องไม่สำเร็จ");
        return;
      }
      showNotice(
        "success",
        `รีเซ็ต PIN ทั้งห้อง ม.${selectedClassroom.grade_level}/${selectedClassroom.room_number} จำนวน ${data.updatedCount ?? students.length} คน เป็น "${defaultPin.trim()}" เรียบร้อยแล้ว`
      );
      await fetchStudents(selectedClassroom.id);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteStudent(student: StudentRow) {
    const confirmed = window.confirm(
      `ต้องการลบรายชื่อ ${student.full_name} (${student.student_code}) ออกจากห้องเรียนนี้หรือไม่?`
    );
    if (!confirmed) return;

    setBusyAction(`delete-${student.id}`);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/students?id=${encodeURIComponent(student.id)}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        showNotice("error", data.error ?? "ลบรายชื่อนักเรียนไม่สำเร็จ");
        return;
      }
      showNotice("success", `ลบรายชื่อ ${student.full_name} เรียบร้อยแล้ว`);
      await Promise.all([
        fetchStudents(selectedClassroomId),
        fetchClassrooms(selectedTermId, selectedClassroomId),
      ]);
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

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Admin Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
            Teacher Admin Panel • Sprint 1
          </span>
          <h1 className="mt-2 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            จัดการปีการศึกษา ห้องเรียน และรายชื่อนักเรียน
          </h1>
          <p className="mt-1 text-sm text-muted">
            เข้าสู่ระบบโดย {adminName ? `${adminName} (${adminEmail})` : adminEmail}
          </p>
        </div>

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

      {/* Admin Sub-Navigation */}
      <AdminSubNav />

      {/* Status Notice */}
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

      {/* Step 1 & 2 Grid: Academic Terms + Classrooms */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Academic Terms Card */}
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 className="font-heading text-lg font-semibold text-foreground">
              1. ปีการศึกษา / ภาคเรียน
            </h2>
          </div>

          <form
            onSubmit={handleCreateTerm}
            className="mt-4 flex flex-wrap items-end gap-3"
          >
            <div className="w-28">
              <label
                htmlFor="term-year"
                className="mb-1 block text-xs font-medium text-muted"
              >
                ปี พ.ศ.
              </label>
              <input
                id="term-year"
                type="number"
                min={2500}
                max={2700}
                required
                value={newTermYear}
                onChange={(e) => setNewTermYear(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>

            <div className="w-32">
              <label
                htmlFor="term-semester"
                className="mb-1 block text-xs font-medium text-muted"
              >
                ภาคเรียนที่
              </label>
              <select
                id="term-semester"
                value={newTermSemester}
                onChange={(e) => setNewTermSemester(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              >
                <option value="1">ภาคเรียนที่ 1</option>
                <option value="2">ภาคเรียนที่ 2</option>
                <option value="3">ภาคฤดูร้อน</option>
              </select>
            </div>

            <label className="flex items-center gap-2 pb-2 text-xs font-medium text-muted">
              <input
                type="checkbox"
                checked={newTermActive}
                onChange={(e) => setNewTermActive(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-accent"
              />
              ตั้งเป็นเทอมปัจจุบัน
            </label>

            <button
              type="submit"
              disabled={busyAction === "create-term"}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
            >
              {busyAction === "create-term" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              เพิ่มภาคเรียน
            </button>
          </form>

          <div className="mt-4 space-y-2">
            {loadingTerms ? (
              <p className="text-sm text-muted">กำลังโหลดปีการศึกษา...</p>
            ) : terms.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted">
                ยังไม่มีปีการศึกษา กรุณาเพิ่มภาคเรียนแรก (เช่น 2/2569)
              </p>
            ) : (
              terms.map((term) => {
                const isSelected = term.id === selectedTermId;
                return (
                  <div
                    key={term.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 transition-colors ${
                      isSelected
                        ? "border-accent bg-accent-soft/60"
                        : "border-border bg-background hover:bg-surface-muted"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedTermId(term.id)}
                      className="flex items-center gap-2 text-left text-sm font-semibold text-foreground cursor-pointer"
                    >
                      <span>
                        ภาคเรียนที่ {term.semester}/{term.year}
                      </span>
                      {term.is_active ? (
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          ปัจจุบัน (Active)
                        </span>
                      ) : null}
                    </button>

                    {!term.is_active ? (
                      <button
                        type="button"
                        onClick={() => handleSetActiveTerm(term.id)}
                        disabled={busyAction === `activate-${term.id}`}
                        className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-accent hover:text-accent cursor-pointer"
                      >
                        ตั้งเป็นเทอมปัจจุบัน
                      </button>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Classrooms Card */}
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <School className="h-5 w-5 text-accent" aria-hidden="true" />
              <h2 className="font-heading text-lg font-semibold text-foreground">
                2. ห้องเรียน
                {selectedTerm
                  ? ` (เทอม ${selectedTerm.semester}/${selectedTerm.year})`
                  : ""}
              </h2>
            </div>
          </div>

          <form
            onSubmit={handleCreateClassroom}
            className="mt-4 flex flex-wrap items-end gap-3"
          >
            <div className="w-28">
              <label
                htmlFor="grade-level"
                className="mb-1 block text-xs font-medium text-muted"
              >
                ระดับชั้น
              </label>
              <select
                id="grade-level"
                value={newGradeLevel}
                onChange={(e) => setNewGradeLevel(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6].map((grade) => (
                  <option key={grade} value={String(grade)}>
                    ม.{grade}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-28">
              <label
                htmlFor="room-number"
                className="mb-1 block text-xs font-medium text-muted"
              >
                ห้องที่
              </label>
              <input
                id="room-number"
                type="text"
                required
                value={newRoomNumber}
                onChange={(e) => setNewRoomNumber(e.target.value)}
                placeholder="เช่น 1"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={!selectedTermId || busyAction === "create-classroom"}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
            >
              {busyAction === "create-classroom" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              สร้างห้องเรียน
            </button>
          </form>

          <div className="mt-4">
            {loadingClassrooms ? (
              <p className="text-sm text-muted">กำลังโหลดห้องเรียน...</p>
            ) : !selectedTermId ? (
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted">
                กรุณาเลือกหรือสร้างปีการศึกษาด้านซ้ายก่อน
              </p>
            ) : activeClassrooms.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted">
                ยังไม่มีห้องเรียนในภาคเรียนนี้ กรุณาสร้างห้องเรียน (เช่น ม.2/1, ม.6/1)
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {activeClassrooms.map((room) => {
                  const isSelected = room.id === selectedClassroomId;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedClassroomId(room.id)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? "border-accent bg-accent text-white shadow-xs"
                          : "border-border bg-background text-foreground hover:border-accent/50 hover:bg-surface-muted"
                      }`}
                    >
                      <span>
                        ม.{room.grade_level}/{room.room_number}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          isSelected
                            ? "bg-white/20 text-white"
                            : "bg-surface-muted text-muted"
                        }`}
                      >
                        {room.student_count} คน
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Step 3: Excel Import & Default PIN Config */}
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-lg font-semibold text-foreground">
              <FileSpreadsheet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              3. นำเข้ารายชื่อนักเรียนจากไฟล์ Excel (.xlsx) &amp; ตั้งค่า PIN เริ่มต้น
            </h2>
            <p className="mt-1 text-sm text-muted">
              รองรับไฟล์ .xlsx / .xls ที่มีคอลัมน์{" "}
              <strong className="text-foreground">รหัสนักเรียน</strong> และ{" "}
              <strong className="text-foreground">ชื่อ-นามสกุล</strong> (เพิ่มคอลัมน์{" "}
              <strong className="text-foreground">ชื่อเล่น</strong> ได้ตามต้องการ)
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted cursor-pointer"
          >
            <Download className="h-4 w-4 text-accent" aria-hidden="true" />
            ดาวน์โหลดไฟล์ตัวอย่าง (.xlsx)
          </button>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-12">
          <div className="md:col-span-3">
            <label
              htmlFor="default-pin"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted"
            >
              PIN เริ่มต้น / PIN สำหรับรีเซ็ต
            </label>
            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="default-pin"
                type="text"
                value={defaultPin}
                onChange={(e) => setDefaultPin(e.target.value)}
                minLength={4}
                maxLength={12}
                placeholder="1234"
                className="w-full rounded-xl border border-border bg-background py-2.5 pr-3 pl-9 font-mono text-sm font-semibold text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <p className="mt-1 text-[11px] text-muted">
              เข้ารหัสด้วย bcrypt ก่อนบันทึกลงฐานข้อมูล
            </p>
          </div>

          <div className="md:col-span-9">
            <label
              htmlFor="excel-upload"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted"
            >
              เลือกไฟล์ Excel เพื่อนำเข้าสู่ห้อง{" "}
              {selectedClassroom
                ? `ม.${selectedClassroom.grade_level}/${selectedClassroom.room_number}`
                : "(กรุณาเลือกห้องเรียนด้านบน)"}
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                id="excel-upload"
                type="file"
                accept=".xlsx,.xls,.csv"
                disabled={!selectedClassroomId}
                onChange={handleExcelFileChange}
                className="block flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-accent-soft file:px-3 file:py-1 file:text-xs file:font-semibold file:text-accent hover:file:bg-accent/20 disabled:opacity-50"
              />

              <button
                type="button"
                onClick={handleConfirmExcelImport}
                disabled={
                  !selectedClassroomId ||
                  parsedRows.length === 0 ||
                  busyAction === "import-excel"
                }
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {busyAction === "import-excel" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="h-4 w-4" aria-hidden="true" />
                )}
                นำเข้า {parsedRows.length > 0 ? `${parsedRows.length} คน` : "รายชื่อ"}
              </button>
            </div>
          </div>
        </div>

        {/* Excel Preview Table */}
        {parsedRows.length > 0 ? (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-background p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">
                ตัวอย่างข้อมูลจากไฟล์ {excelFileName} (พร้อมนำเข้า {parsedRows.length} คน)
              </p>
              <button
                type="button"
                onClick={() => {
                  setParsedRows([]);
                  setExcelFileName(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="text-xs font-medium text-muted hover:text-red-500 cursor-pointer"
              >
                ยกเลิกไฟล์นี้
              </button>
            </div>
            <div className="mt-3 max-h-48 overflow-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-surface-muted text-muted">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">รหัสนักเรียน</th>
                    <th className="px-3 py-2">ชื่อ-นามสกุล</th>
                    <th className="px-3 py-2">ชื่อเล่น</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {parsedRows.slice(0, 10).map((row, idx) => (
                    <tr key={`${row.student_code}-${idx}`}>
                      <td className="px-3 py-1.5 text-muted">{idx + 1}</td>
                      <td className="px-3 py-1.5 font-mono font-medium text-foreground">
                        {row.student_code}
                      </td>
                      <td className="px-3 py-1.5 text-foreground">
                        {row.full_name}
                      </td>
                      <td className="px-3 py-1.5 text-muted">
                        {row.nickname || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {parsedRows.length > 10 ? (
              <p className="mt-2 text-xs text-muted">
                แสดง 10 รายชื่อแรกจากทั้งหมด {parsedRows.length} รายชื่อ
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Step 4: Student Roster Table + Add Single + One-Click PIN Reset */}
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 className="font-heading text-lg font-semibold text-foreground">
              4. รายชื่อนักเรียน{" "}
              {selectedClassroom
                ? `ห้อง ม.${selectedClassroom.grade_level}/${selectedClassroom.room_number} (${activeStudents.length} คน)`
                : ""}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหารหัส หรือชื่อนักเรียน..."
                className="w-56 rounded-xl border border-border bg-background py-2 pr-3 pl-9 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleResetClassroomPin}
              disabled={
                !selectedClassroom ||
                activeStudents.length === 0 ||
                busyAction === "reset-room"
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:text-amber-300 cursor-pointer"
            >
              {busyAction === "reset-room" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              )}
              รีเซ็ต PIN ทั้งห้องเป็น {defaultPin}
            </button>
          </div>
        </div>

        {/* Add single student quick form */}
        <form
          onSubmit={handleAddSingleStudent}
          className="mt-4 flex flex-wrap items-end gap-2.5 rounded-xl border border-border bg-background p-3.5"
        >
          <div className="w-36">
            <label
              htmlFor="single-code"
              className="mb-1 block text-xs font-medium text-muted"
            >
              รหัสนักเรียน
            </label>
            <input
              id="single-code"
              type="text"
              required
              disabled={!selectedClassroomId}
              value={singleCode}
              onChange={(e) => setSingleCode(e.target.value)}
              placeholder="69041"
              className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-foreground focus:border-accent focus:outline-none disabled:opacity-50"
            />
          </div>

          <div className="min-w-48 flex-1">
            <label
              htmlFor="single-name"
              className="mb-1 block text-xs font-medium text-muted"
            >
              ชื่อ-นามสกุล
            </label>
            <input
              id="single-name"
              type="text"
              required
              disabled={!selectedClassroomId}
              value={singleName}
              onChange={(e) => setSingleName(e.target.value)}
              placeholder="เด็กหญิงสมหญิง รักคณิต"
              className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-foreground focus:border-accent focus:outline-none disabled:opacity-50"
            />
          </div>

          <div className="w-32">
            <label
              htmlFor="single-nickname"
              className="mb-1 block text-xs font-medium text-muted"
            >
              ชื่อเล่น (ถ้ามี)
            </label>
            <input
              id="single-nickname"
              type="text"
              disabled={!selectedClassroomId}
              value={singleNickname}
              onChange={(e) => setSingleNickname(e.target.value)}
              placeholder="หญิง"
              className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-foreground focus:border-accent focus:outline-none disabled:opacity-50"
            />
          </div>

          <button
            type="submit"
            disabled={!selectedClassroomId || busyAction === "add-student"}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
          >
            {busyAction === "add-student" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            เพิ่มรายคน
          </button>
        </form>

        {/* Roster Table */}
        <div className="mt-4 overflow-x-auto rounded-xl border border-border">
          {loadingStudents ? (
            <div className="p-8 text-center text-sm text-muted">
              กำลังโหลดรายชื่อนักเรียน...
            </div>
          ) : !selectedClassroomId ? (
            <div className="p-8 text-center text-sm text-muted">
              กรุณาเลือกหรือสร้างห้องเรียนเพื่อดูรายชื่อนักเรียน
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">
              {activeStudents.length === 0
                ? "ยังไม่มีรายชื่อนักเรียนในห้องนี้ สามารถนำเข้าจากไฟล์ Excel ด้านบนได้ทันที"
                : "ไม่พบนักเรียนที่ตรงกับคำค้นหา"}
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted text-xs font-semibold uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">รหัสนักเรียน</th>
                  <th className="px-4 py-3">ชื่อ-นามสกุล</th>
                  <th className="px-4 py-3">ชื่อเล่น</th>
                  <th className="px-4 py-3">สถานะเซสชัน</th>
                  <th className="px-4 py-3 text-right">จัดการ PIN / ลบ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {filteredStudents.map((student, index) => (
                  <tr
                    key={student.id}
                    className="transition-colors hover:bg-surface-muted/50"
                  >
                    <td className="px-4 py-3 text-xs text-muted">
                      {index + 1}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-foreground">
                      {student.student_code}
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {student.full_name}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {student.nickname || "-"}
                    </td>
                    <td className="px-4 py-3">
                      {student.has_active_session ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          กำลังออนไลน์
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-surface-muted px-2.5 py-0.5 text-xs text-muted">
                          ยังไม่ได้ล็อกอิน
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleResetStudentPin(student)}
                          disabled={busyAction === `reset-${student.id}`}
                          title={`รีเซ็ต PIN เป็น ${defaultPin}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-accent hover:text-accent disabled:opacity-50 cursor-pointer"
                        >
                          {busyAction === `reset-${student.id}` ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          รีเซ็ต PIN
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteStudent(student)}
                          disabled={busyAction === `delete-${student.id}`}
                          aria-label={`ลบ ${student.full_name}`}
                          title="ลบนักเรียน"
                          className="inline-flex items-center justify-center rounded-lg border border-border bg-background p-1.5 text-muted transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-600 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
