import React, { useState, useMemo, useEffect, useCallback, createContext, useContext, useRef } from "react";
import {
  LayoutDashboard, CalendarDays, ClipboardList, FileText, Users, BarChart3,
  Plus, Search, Pencil, Trash2, X, Check, ChevronLeft, ChevronRight, ChevronDown,
  MapPin, Home, Building2, Plane, Bell, Menu, AlertCircle, CheckCircle2, XCircle,
  Clock, Filter, UserCheck, CalendarClock, Coffee, ShieldCheck, ArrowRight, Download,
  Users2, History, CheckCheck, TrendingUp, Layers, MessageSquare, Ban, CalendarRange, Activity,
  ListChecks, Flag, LayoutGrid, AlertTriangle, List, HelpCircle, BookOpen, Rocket, Lightbulb, Eye, MoreVertical
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend,
  AreaChart, Area,
} from "recharts";

import {
    fetchMappedTeamFlowData,
    createTask as createTaskDb,
    updateTask as updateTaskDb,
    deleteTask as deleteTaskDb,
    updateSchedule as updateScheduleDb,
    upsertSchedule as upsertScheduleDb,
    deleteSchedule as deleteScheduleDb,
  } from "../lib/teamflowService";

/* =========================================================================
   i18n / META
   ========================================================================= */
const WD = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const WD_FULL = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

const TYPE_META = {
  office:     { label: "Văn phòng",      short: "VP",     icon: Building2, dot: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-700 border-emerald-200", solid: "#10b981", soft: "#ecfdf5" },
  remote:     { label: "Remote",         short: "Remote", icon: Home,      dot: "bg-blue-500",    chip: "bg-blue-50 text-blue-700 border-blue-200",         solid: "#3b82f6", soft: "#eff6ff" },
  off:        { label: "Ngày nghỉ",      short: "Off",    icon: Ban,       dot: "bg-slate-400",   chip: "bg-slate-100 text-slate-600 border-slate-300",     solid: "#94a3b8", soft: "#f8fafc" },
  leave:      { label: "Nghỉ phép",      short: "Nghỉ",   icon: Plane,     dot: "bg-rose-500",    chip: "bg-rose-50 text-rose-700 border-rose-200",         solid: "#f43f5e", soft: "#fff1f2" },
  half_leave: { label: "Nghỉ nửa ngày",  short: "1/2",    icon: Coffee,    dot: "bg-amber-500",   chip: "bg-amber-50 text-amber-700 border-amber-200",      solid: "#f59e0b", soft: "#fffbeb" },
};
const TYPE_ORDER = ["office", "remote", "off", "leave", "half_leave"];
const WORK_TYPES = ["office", "remote"];

const LEAVE_TYPE = { annual: "Nghỉ phép năm", sick: "Nghỉ ốm", personal: "Nghỉ việc riêng" };
const LEAVE_TYPE_TO_SCHEDULE = { annual: "leave", sick: "leave", personal: "leave" };
const LEAVE_STATUS = {
  pending:  { label: "Chờ duyệt", chip: "bg-amber-50 text-amber-700 border-amber-200" },
  approved: { label: "Đã duyệt",  chip: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  rejected: { label: "Từ chối",   chip: "bg-rose-50 text-rose-700 border-rose-200" },
};

const PRIORITY_META = {
  low:      { label: "Thấp",       chip: "bg-slate-100 text-slate-600 border-slate-300", solid: "#94a3b8", rank: 1 },
  medium:   { label: "Trung bình", chip: "bg-blue-50 text-blue-700 border-blue-200",     solid: "#3b82f6", rank: 2 },
  high:     { label: "Cao",        chip: "bg-amber-50 text-amber-700 border-amber-200",   solid: "#f59e0b", rank: 3 },
  critical: { label: "Khẩn cấp",   chip: "bg-rose-50 text-rose-700 border-rose-200",      solid: "#f43f5e", rank: 4 },
};
const PRIORITY_ORDER = ["low", "medium", "high", "critical"];
const TASK_STATUS_META = {
  todo:        { label: "Cần làm",    chip: "bg-slate-100 text-slate-600 border-slate-300", solid: "#94a3b8" },
  in_progress: { label: "Đang làm",   chip: "bg-blue-50 text-blue-700 border-blue-200",     solid: "#3b82f6" },
  review:      { label: "Chờ duyệt",  chip: "bg-violet-50 text-violet-700 border-violet-200", solid: "#8b5cf6" },
  done:        { label: "Hoàn thành", chip: "bg-emerald-50 text-emerald-700 border-emerald-200", solid: "#10b981" },
};
const TASK_STATUS_ORDER = ["todo", "in_progress", "review", "done"];

// Recurring weekly pattern (1=Mon .. 5=Fri). Days not defined default to "off".
const WEEK_PATTERN = {
  1: { emp_2: "office", emp_3: "office", emp_1: "off" },  // Thứ Hai
  2: { emp_1: "office", emp_3: "office", emp_2: "off" },  // Thứ Ba
  3: { emp_1: "office", emp_2: "off", emp_3: "off" },     // Thứ Tư
  4: { emp_1: "off", emp_2: "off", emp_3: "off" },        // Thứ Năm (ngoài lịch cố định)
  5: { emp_1: "off", emp_2: "off", emp_3: "off" },        // Thứ Sáu (ngoài lịch cố định)
};

/* =========================================================================
   DATE HELPERS
   ========================================================================= */
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const todayStr = () => ymd(new Date());
const addDays = (d, n) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
const startOfWeek = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); const day = x.getDay(); return addDays(x, day === 0 ? -6 : 1 - day); }; // Monday
const isPast = (s) => s < todayStr();
const isWeekend = (d) => d.getDay() === 0 || d.getDay() === 6;
const fmtDate = (s) => { const d = parseYmd(s); return `${WD[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
const fmtShort = (s) => { const d = parseYmd(s); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
const monthLabel = (d) => `Tháng ${d.getMonth() + 1}, ${d.getFullYear()}`;
const uid = () => Math.random().toString(36).slice(2, 9);

const RANGE_LABELS = { today: "Hôm nay", week: "Tuần này", month: "Tháng này", all: "Tất cả" };
const rangeBounds = (key) => {
  const base = new Date(); base.setHours(0, 0, 0, 0);
  if (key === "today") return [todayStr(), todayStr()];
  if (key === "week") { const s = startOfWeek(base); return [ymd(s), ymd(addDays(s, 6))]; }
  if (key === "month") {
    const s = new Date(base.getFullYear(), base.getMonth(), 1);
    const e = new Date(base.getFullYear(), base.getMonth() + 1, 0);
    return [ymd(s), ymd(e)];
  }
  return [null, null];
};
const inRange = (date, [a, b]) => (!a || date >= a) && (!b || date <= b);
const isOverdue = (task) => task.status !== "done" && task.dueDate < todayStr();

/* =========================================================================
   DEMO DATA — team of 15
   ========================================================================= */
const PALETTE = ["#4f46e5", "#0ea5e9", "#059669", "#d97706", "#db2777", "#7c3aed",
  "#0891b2", "#ea580c", "#16a34a", "#dc2626", "#2563eb", "#9333ea",
  "#ca8a04", "#0d9488", "#e11d48"];

const RAW_PEOPLE = [
  ["Phạm Quốc Việt", "Nhóm Thực tập", "manager"], // tài khoản trưởng nhóm để theo dõi & duyệt
  ["Nguyễn Hoàng Vũ", "Nhóm Thực tập", "member"],
  ["Hà Trang", "Nhóm Thực tập", "member"],
];

const initialsOf = (name) => {
  const parts = name.trim().split(" ");
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

function seedData() {
  const employees = RAW_PEOPLE.map((p, i) => ({
    id: "emp_" + (i + 1),
    name: p[0],
    department: p[1],
    role: p[2],
    initials: initialsOf(p[0]),
    color: PALETTE[i % PALETTE.length],
  }));

  // Schedules from a fixed recurring weekly pattern (-7 .. +18 days)
  const schedules = [];
  const base = new Date(); base.setHours(0, 0, 0, 0);
  for (let off = -7; off <= 18; off++) {
    const d = addDays(base, off);
    const dow = d.getDay();
    const pat = WEEK_PATTERN[dow];
    if (!pat) continue; // skip weekends
    const dateStr = ymd(d);
    employees.forEach((emp) => {
      schedules.push({ id: "sch_" + uid(), employeeId: emp.id, date: dateStr, type: pat[emp.id] || "off", notes: "" });
    });
  }

  // Real backlog of tasks for the intern team
  const D = (n) => ymd(addDays(base, n));
  const taskDefs = [
    ["CV-001", "Rà soát yêu cầu (Requirement Review)", "Đọc và tổng hợp yêu cầu cho hệ thống quản lý lịch & công việc.", "emp_1", "high", "in_progress", -2, 3, 55],
    ["CV-002", "Đánh giá giao diện (UI Review)", "Soát xét giao diện dashboard và lịch team, đề xuất cải thiện.", "emp_3", "medium", "todo", 0, 4, 0],
    ["CV-003", "Nâng cấp Artifact (Artifact Enhancement)", "Bổ sung module quản lý công việc vào ứng dụng hiện có.", "emp_2", "high", "review", -3, 1, 85],
    ["CV-004", "Lập kế hoạch sprint tuần", "Phân bổ công việc và xác định mục tiêu trong tuần cho cả nhóm.", "emp_1", "medium", "todo", 0, 2, 0],
    ["CV-005", "Tổng hợp báo cáo tuần", "Báo cáo tiến độ và thống kê chấm công gửi mentor.", "emp_1", "low", "done", -5, -1, 100],
    ["CV-006", "Họp review cùng mentor", "Trình bày kết quả và nhận phản hồi từ mentor.", "emp_1", "critical", "in_progress", -4, -1, 40], // overdue
    ["CV-007", "Sửa lỗi hiển thị lịch", "Khắc phục lỗi hiển thị ca làm việc trên chế độ xem tuần.", "emp_2", "high", "in_progress", -1, 2, 30],
    ["CV-008", "Thiết kế lại dashboard", "Tối ưu bố cục KPI và biểu đồ cho góc nhìn quản lý.", "emp_3", "high", "in_progress", -2, 5, 60],
    ["CV-009", "Cập nhật style guide", "Chuẩn hoá màu sắc, typography và component dùng chung.", "emp_3", "low", "done", -6, -2, 100],
  ];
  const tasks = taskDefs.map((t) => ({
    id: "task_" + uid(), code: t[0], name: t[1], description: t[2], assigneeId: t[3],
    priority: t[4], status: t[5], startDate: D(t[6]), dueDate: D(t[7]), progress: t[8], createdAt: D(t[6]),
  }));

  const leaves = []; // real deployment starts with no leave requests
  return { employees, schedules, leaves, tasks };
}

/* =========================================================================
   STORE  (in-memory; swap init/persist for localStorage in your own repo)
   ========================================================================= */
const StoreCtx = createContext(null);
const useStore = () => useContext(StoreCtx);

const TEAMFLOW_STORAGE_KEY = "teamflow_data_v1";

function normalizeTeamFlowData(input) {
  const seeded = seedData();

  return {
    employees: Array.isArray(input?.employees) ? input.employees : seeded.employees,
    schedules: Array.isArray(input?.schedules) ? input.schedules : seeded.schedules,
    leaves: Array.isArray(input?.leaves) ? input.leaves : [],
    tasks: Array.isArray(input?.tasks) ? input.tasks : seeded.tasks,
  };
}

function loadTeamFlowData() {
  try {
    const saved = localStorage.getItem(TEAMFLOW_STORAGE_KEY);

    if (!saved) {
      return seedData();
    }

    const parsed = JSON.parse(saved);
    return normalizeTeamFlowData(parsed);
  } catch (error) {
    console.error("Cannot load TeamFlow data from localStorage:", error);
    return seedData();
  }
}

function StoreProvider({ children }) {
    const [data, setData] = useState(() => loadTeamFlowData());
    const [currentUserId, setCurrentUserId] = useState("emp_1");
    const [toasts, setToasts] = useState([]);

    useEffect(() => {
        let cancelled = false;
    
        async function loadFromSupabase() {
          try {
            const supabaseData = await fetchMappedTeamFlowData();
            const normalized = normalizeTeamFlowData(supabaseData);
    
            if (!cancelled) {
              setData(normalized);
              localStorage.setItem(TEAMFLOW_STORAGE_KEY, JSON.stringify(normalized));
            }
          } catch (error) {
            console.error("Cannot load TeamFlow data from Supabase:", error);
          }
        }
    
        loadFromSupabase();
    
        return () => {
          cancelled = true;
        };
      }, []);
  
    useEffect(() => {
      try {
        localStorage.setItem(TEAMFLOW_STORAGE_KEY, JSON.stringify(data));
      } catch (error) {
        console.error("Cannot save TeamFlow data to localStorage:", error);
      }
    }, [data]);
  
    const currentUser = data.employees.find((e) => e.id === currentUserId);
    const isManager = currentUser?.role === "manager";

  const toast = useCallback((msg, kind = "success") => {
    const id = uid();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  // ---- Schedule actions ----
  const findSchedule = (employeeId, date) =>
    data.schedules.find((s) => s.employeeId === employeeId && s.date === date);

  const saveSchedule = (form, editingId) => {
    // BR-004 required fields
    if (!form.employeeId || !form.date || !form.type)
      return { ok: false, msg: "Vui lòng nhập đầy đủ các trường bắt buộc." };
  
    // BR-003 past schedules cannot be edited (or created)
    if (isPast(form.date))
      return { ok: false, msg: "BR-003 · Không thể tạo/sửa lịch cho ngày trong quá khứ." };
  
    // BR-001 one status per employee per day
    const clash = data.schedules.find(
      (s) => s.employeeId === form.employeeId && s.date === form.date && s.id !== editingId
    );
    if (clash)
      return { ok: false, msg: "BR-001 · Nhân viên này đã có trạng thái cho ngày đã chọn." };
  
    if (editingId) {
      setData((d) => ({
        ...d,
        schedules: d.schedules.map((s) =>
          s.id === editingId ? { ...s, ...form } : s
        ),
      }));
  
      updateScheduleDb(editingId, {
        employee_id: form.employeeId,
        work_date: form.date,
        status: form.type,
        note: form.notes || "",
      }).catch((error) => {
        console.error("Cannot sync updated schedule to Supabase:", error);
        toast("Không thể đồng bộ lịch làm việc lên Supabase.", "error");
      });
  
      return { ok: true };
    }
  
    const newScheduleId = "sch_" + uid();
    const newSchedule = {
      id: newScheduleId,
      ...form,
    };
  
    setData((d) => ({
      ...d,
      schedules: [...d.schedules, newSchedule],
    }));
  
    upsertScheduleDb({
      id: newScheduleId,
      employee_id: form.employeeId,
      work_date: form.date,
      status: form.type,
      note: form.notes || "",
    }).catch((error) => {
      console.error("Cannot sync new schedule to Supabase:", error);
      toast("Không thể đồng bộ lịch làm việc mới lên Supabase.", "error");
    });
  
    return { ok: true };
  };

  // Quick upsert used by the simplified schedule screen (one status per day = BR-001)
  const upsertSchedule = (employeeId, date, type) => {
    if (isPast(date))
      return { ok: false, msg: "BR-003 · Không thể sửa lịch của ngày đã qua." };
  
    const existing = data.schedules.find((s) => s.employeeId === employeeId && s.date === date);
    const scheduleId = existing?.id || "sch_" + uid();
  
    setData((d) => {
      const ex = d.schedules.find((s) => s.employeeId === employeeId && s.date === date);
  
      if (ex) {
        return {
          ...d,
          schedules: d.schedules.map((s) =>
            s.id === ex.id ? { ...s, type } : s
          ),
        };
      }
  
      return {
        ...d,
        schedules: [...d.schedules, { id: scheduleId, employeeId, date, type, notes: "" }],
      };
    });
  
    upsertScheduleDb({
      id: scheduleId,
      employee_id: employeeId,
      work_date: date,
      status: type,
      note: existing?.notes || "",
    }).catch((error) => {
      console.error("Cannot sync quick schedule update to Supabase:", error);
      toast("Không thể đồng bộ cập nhật lịch lên Supabase.", "error");
    });
  
    return { ok: true };
  };

  const clearSchedule = (employeeId, date) => {
    if (isPast(date))
      return { ok: false, msg: "BR-003 · Không thể sửa lịch của ngày đã qua." };
  
    const existing = data.schedules.find((s) => s.employeeId === employeeId && s.date === date);
  
    setData((d) => ({
      ...d,
      schedules: d.schedules.filter((s) => !(s.employeeId === employeeId && s.date === date)),
    }));
  
    if (existing) {
      deleteScheduleDb(existing.id).catch((error) => {
        console.error("Cannot clear schedule from Supabase:", error);
        toast("Không thể xóa lịch trên Supabase.", "error");
      });
    }
  
    return { ok: true };
  };

  const deleteSchedule = (id) => {
    setData((d) => ({
      ...d,
      schedules: d.schedules.filter((s) => s.id !== id),
    }));
  
    deleteScheduleDb(id).catch((error) => {
      console.error("Cannot delete schedule from Supabase:", error);
      toast("Không thể xóa lịch trên Supabase.", "error");
    });
  };

  // Bulk create: many employees, one date, one type. Respects BR-003 + BR-001.
  const bulkCreateSchedule = ({ employeeIds, date, type, notes, overwrite }) => {
    if (!employeeIds.length || !date || !type)
      return { ok: false, msg: "Chọn ít nhất một nhân viên, ngày và hình thức làm việc." };
    if (isPast(date))
      return { ok: false, msg: "BR-003 · Không thể tạo lịch cho ngày trong quá khứ." };
    let created = 0, skipped = 0;
    setData((d) => {
      let schedules = [...d.schedules];
      employeeIds.forEach((empId) => {
        const ex = schedules.find((s) => s.employeeId === empId && s.date === date);
        if (ex) {
          if (overwrite) { schedules = schedules.map((s) => (s.id === ex.id ? { ...s, type, notes } : s)); created++; }
          else skipped++;
        } else {
          schedules.push({ id: "sch_" + uid(), employeeId: empId, date, type, notes });
          created++;
        }
      });
      return { ...d, schedules };
    });
    return { ok: true, created, skipped };
  };

  // ---- Leave actions ----
  const createLeave = (form) => {
    if (!form.employeeId || !form.date || !form.leaveType || !form.reason.trim())
      return { ok: false, msg: "Vui lòng nhập đầy đủ các trường bắt buộc." };
    setData((d) => ({
      ...d,
      leaves: [
        ...d.leaves,
        { id: "lv_" + uid(), ...form, status: "pending", createdAt: todayStr() },
      ],
    }));
    return { ok: true };
  };

  // BR-002: approving a leave auto-updates the calendar
  const setLeaveStatus = (id, status, meta = {}) => {
    setData((d) => {
      const lv = d.leaves.find((l) => l.id === id);
      let schedules = d.schedules;
      if (lv && status === "approved") {
        const stype = LEAVE_TYPE_TO_SCHEDULE[lv.leaveType] || "leave";
        const ex = schedules.find((s) => s.employeeId === lv.employeeId && s.date === lv.date);
        if (ex) {
          schedules = schedules.map((s) =>
            s.id === ex.id ? { ...s, type: stype, notes: "Tự động từ đơn nghỉ phép" } : s);
        } else {
          schedules = [...schedules, {
            id: "sch_" + uid(), employeeId: lv.employeeId, date: lv.date,
            type: stype, notes: "Tự động từ đơn nghỉ phép",
          }];
        }
      }
      return {
        ...d, schedules,
        leaves: d.leaves.map((l) => (l.id === id ? {
          ...l, status,
          approverName: meta.approverName || currentUser?.name || "—",
          decidedAt: todayStr(),
          rejectionReason: status === "rejected" ? (meta.rejectionReason || "") : null,
        } : l)),
      };
    });
  };

  const deleteLeave = (id) =>
    setData((d) => ({ ...d, leaves: d.leaves.filter((l) => l.id !== id) }));

  // ---- Task actions ----
  const nextTaskCode = () => {
    const nums = data.tasks.map((t) => parseInt((t.code || "").replace(/\D/g, ""), 10)).filter((n) => !isNaN(n));
    const next = (nums.length ? Math.max(...nums) : 0) + 1;
    return "CV-" + String(next).padStart(3, "0");
  };

  const saveTask = (form, editingId) => {
    // BR-004 required fields
    if (!form.name.trim() || !form.assigneeId || !form.startDate || !form.dueDate || !form.priority || !form.status)
      return { ok: false, msg: "Vui lòng nhập đầy đủ các trường bắt buộc." };
  
    // BR-006 due date must be after start date
    if (form.dueDate <= form.startDate)
      return { ok: false, msg: "BR-006 · Hạn hoàn thành phải sau ngày bắt đầu." };
  
    // BR-007 completed tasks cannot be edited unless reopened
    if (editingId) {
      const existing = data.tasks.find((t) => t.id === editingId);
      if (existing && existing.status === "done" && form.status === "done")
        return { ok: false, msg: "BR-007 · Công việc đã hoàn thành. Hãy mở lại trước khi chỉnh sửa." };
    }
  
    const progress = form.status === "done" ? 100 : (form.progress ?? 0);
  
    if (editingId) {
      setData((d) => ({
        ...d,
        tasks: d.tasks.map((t) => (t.id === editingId ? { ...t, ...form, progress } : t)),
      }));
  
      updateTaskDb(editingId, {
        title: form.name,
        description: form.description || "",
        assignee_id: form.assigneeId,
        status: form.status,
        priority: form.priority,
        start_date: form.startDate,
        due_date: form.dueDate,
        completed_at: form.status === "done" ? new Date().toISOString() : null,
      }).catch((error) => {
        console.error("Cannot sync updated task to Supabase:", error);
        toast("Không thể đồng bộ công việc lên Supabase.", "error");
      });
  
      return { ok: true };
    }
  
    const newTaskId = "task_" + uid();
    const newTaskCode = nextTaskCode();
    const newTask = {
      id: newTaskId,
      code: newTaskCode,
      createdAt: todayStr(),
      ...form,
      progress,
    };
  
    setData((d) => ({
      ...d,
      tasks: [...d.tasks, newTask],
    }));
  
    createTaskDb({
      id: newTaskId,
      title: form.name,
      description: form.description || "",
      assignee_id: form.assigneeId,
      status: form.status,
      priority: form.priority,
      start_date: form.startDate,
      due_date: form.dueDate,
    }).catch((error) => {
      console.error("Cannot sync new task to Supabase:", error);
      toast("Không thể đồng bộ công việc mới lên Supabase.", "error");
    });
  
    return { ok: true };
  };

  const setTaskStatus = (id, status) => {
    setData((d) => ({
      ...d,
      tasks: d.tasks.map((t) =>
        t.id === id
          ? { ...t, status, progress: status === "done" ? 100 : (t.status === "done" ? 50 : t.progress) }
          : t
      ),
    }));
  
    updateTaskDb(id, {
      status,
      completed_at: status === "done" ? new Date().toISOString() : null,
    }).catch((error) => {
      console.error("Cannot sync task status to Supabase:", error);
      toast("Không thể đồng bộ trạng thái công việc lên Supabase.", "error");
    });
  };

  const reopenTask = (id) => {
    setData((d) => ({
      ...d,
      tasks: d.tasks.map((t) =>
        t.id === id
          ? { ...t, status: "in_progress", progress: Math.min(t.progress, 90) }
          : t
      ),
    }));
  
    updateTaskDb(id, {
      status: "in_progress",
      completed_at: null,
    }).catch((error) => {
      console.error("Cannot sync reopened task to Supabase:", error);
      toast("Không thể đồng bộ việc mở lại công việc lên Supabase.", "error");
    });
  };

  const deleteTask = (id) => {
    setData((d) => ({
      ...d,
      tasks: d.tasks.filter((t) => t.id !== id),
    }));
  
    deleteTaskDb(id).catch((error) => {
      console.error("Cannot delete task from Supabase:", error);
      toast("Không thể xóa công việc trên Supabase.", "error");
    });
  };

  const value = {
    ...data, currentUser, currentUserId, setCurrentUserId, isManager,
    toast, toasts, findSchedule, saveSchedule, deleteSchedule, bulkCreateSchedule, upsertSchedule, clearSchedule,
    createLeave, setLeaveStatus, deleteLeave,
    saveTask, setTaskStatus, reopenTask, deleteTask,
    departments: Array.from(new Set(data.employees.map((e) => e.department))),
  };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}
// placeholder removed

/* =========================================================================
   UI PRIMITIVES
   ========================================================================= */
function Button({ variant = "primary", size = "md", className = "", children, ...p }) {
  const base = "inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none";
  const sizes = { sm: "text-xs px-2.5 py-1.5", md: "text-sm px-3.5 py-2", lg: "text-base px-5 py-2.5", icon: "p-2" };
  const variants = {
    primary: "bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm",
    ghost: "text-slate-600 hover:bg-slate-100",
    outline: "border border-slate-300 text-slate-700 bg-white hover:bg-slate-50",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
    success: "bg-emerald-600 text-white hover:bg-emerald-700",
    subtle: "bg-slate-100 text-slate-700 hover:bg-slate-200",
  };
  return <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...p}>{children}</button>;
}

function Card({ className = "", children, ...rest }) {
  return <div className={`bg-white border border-slate-200 rounded-xl shadow-sm ${className}`} {...rest}>{children}</div>;
}

function Badge({ className = "", children }) {
  return <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${className}`}>{children}</span>;
}

function TypeBadge({ type }) {
  const m = TYPE_META[type]; if (!m) return null; const I = m.icon;
  return <Badge className={m.chip}><I size={12} />{m.label}</Badge>;
}

function Avatar({ emp, size = 32 }) {
  return (
    <div className="rounded-full flex items-center justify-center text-white font-semibold shrink-0"
      style={{ backgroundColor: emp.color, width: size, height: size, fontSize: size * 0.38 }}>
      {emp.initials}
    </div>
  );
}

function Field({ label, required, children, hint }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{label}{required && <span className="text-rose-500"> *</span>}</span>
      <div className="mt-1.5">{children}</div>
      {hint && <span className="text-xs text-slate-400 mt-1 block">{hint}</span>}
    </label>
  );
}

const inputCls = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400";
function Input(p) { return <input className={inputCls} {...p} />; }
function Textarea(p) { return <textarea className={`${inputCls} resize-none`} rows={3} {...p} />; }
function Select({ children, ...p }) {
  return <div className="relative"><select className={`${inputCls} appearance-none pr-9`} {...p}>{children}</select>
    <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" /></div>;
}

function Segmented({ options, value, onChange, size = "md" }) {
  const pad = size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm";
  return (
    <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden bg-white">
      {options.map(([k, l]) => (
        <button key={k} onClick={() => onChange(k)}
          className={`${pad} font-medium transition-colors ${value === k ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}>{l}</button>
      ))}
    </div>
  );
}
const QUICK_RANGE_OPTS = [["today", "Hôm nay"], ["week", "Tuần này"], ["month", "Tháng này"], ["all", "Tất cả"]];

function Modal({ open, onClose, title, children, footer, width = "max-w-lg" }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-6 overflow-y-auto bg-slate-900/40 backdrop-blur-sm">
      <div className={`bg-white w-full ${width} rounded-2xl shadow-xl mt-6 sm:mt-16 animate-[fadeIn_.15s_ease]`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="font-semibold text-slate-800">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 rounded-lg p-1 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="px-5 py-4 border-t border-slate-200 flex justify-end gap-2 bg-slate-50 rounded-b-2xl">{footer}</div>}
      </div>
    </div>
  );
}

function EmptyState({ icon: I = FileText, title, desc, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3"><I size={22} /></div>
      <p className="font-medium text-slate-700">{title}</p>
      {desc && <p className="text-sm text-slate-400 mt-1 max-w-sm">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

function Toasts() {
  const { toasts } = useStore();
  const icons = { success: CheckCircle2, error: XCircle, info: AlertCircle };
  const colors = { success: "text-emerald-600 border-emerald-200", error: "text-rose-600 border-rose-200", info: "text-indigo-600 border-indigo-200" };
  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2">
      {toasts.map((t) => { const I = icons[t.kind]; return (
        <div key={t.id} className={`bg-white border ${colors[t.kind]} shadow-lg rounded-lg px-4 py-3 flex items-center gap-2 text-sm text-slate-700 min-w-[260px]`}>
          <I size={16} className={colors[t.kind]} /><span>{t.msg}</span>
        </div>); })}
    </div>
  );
}

/* =========================================================================
   KPI CARD
   ========================================================================= */
function Kpi({ icon: I, label, value, accent, sub }) {
  return (
    <Card className="p-5 relative overflow-hidden hover:shadow-md transition-shadow">
      <span className="absolute left-0 top-0 h-full w-1" style={{ background: accent }} />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
          <p className="text-3xl font-bold text-slate-900 mt-2 tabular-nums leading-none">{value}</p>
          {sub && <p className="text-xs text-slate-400 mt-2">{sub}</p>}
        </div>
        <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ backgroundColor: accent + "1a", color: accent }}>
          <I size={22} />
        </div>
      </div>
    </Card>
  );
}

function SectionHead({ icon: I, color = "text-indigo-500", title, action }) {
  return (
    <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
      <h3 className="font-semibold text-slate-800 flex items-center gap-2">{I && <I size={16} className={color} />}{title}</h3>
      {action}
    </div>
  );
}

function AvailabilityBar({ counts, total }) {
  const segs = [...TYPE_ORDER.map((t) => ({ key: t, n: counts[t] || 0, color: TYPE_META[t].solid, label: TYPE_META[t].label })),
    { key: "none", n: counts.none || 0, color: "#cbd5e1", label: "Chưa có lịch" }];
  return (
    <div>
      <div className="flex h-3 rounded-full overflow-hidden bg-slate-100">
        {segs.filter((s) => s.n > 0).map((s) => (
          <div key={s.key} style={{ width: `${(s.n / total) * 100}%`, background: s.color }} title={`${s.label}: ${s.n}`} />
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
        {segs.map((s) => (
          <div key={s.key} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-slate-600"><span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />{s.label}</span>
            <span className="font-semibold text-slate-800 tabular-nums">{s.n}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* =========================================================================
   DASHBOARD
   ========================================================================= */
function statusFor(schedules, empId, date) {
  const s = schedules.find((x) => x.employeeId === empId && x.date === date);
  return s ? s.type : null;
}

const ACTION_TONE = {
  indigo: { bg: "bg-indigo-50", ic: "text-indigo-600" },
  rose: { bg: "bg-rose-50", ic: "text-rose-600" },
  amber: { bg: "bg-amber-50", ic: "text-amber-600" },
  emerald: { bg: "bg-emerald-50", ic: "text-emerald-600" },
  slate: { bg: "bg-slate-100", ic: "text-slate-500" },
};

function Dashboard({ go }) {
  const { employees, schedules, tasks, setTaskStatus, deleteTask, toast } = useStore();
  const today = todayStr();
  const isWork = (t) => WORK_TYPES.includes(t);
  const empById = (id) => employees.find((e) => e.id === id);

  const [editDate, setEditDate] = useState(null);
  const [taskOpen, setTaskOpen] = useState(false);
  const [taskEditing, setTaskEditing] = useState(null);
  const [confirmDel, setConfirmDel] = useState(null);

  const openCreateTask = () => { setTaskEditing(null); setTaskOpen(true); };
  const openTask = (t) => { setTaskEditing(t); setTaskOpen(true); };
  const complete = (t) => { setTaskStatus(t.id, "done"); toast("Đã đánh dấu hoàn thành."); };

  const todays = employees.map((e) => ({ emp: e, type: statusFor(schedules, e.id, today) }));
  const working = todays.filter((t) => isWork(t.type));
  const off = todays.filter((t) => !isWork(t.type));
  const ws = startOfWeek(new Date());
  const weekDays = Array.from({ length: 5 }, (_, i) => addDays(ws, i));

  const openTasks = tasks.filter((t) => t.status !== "done");
  const todaysTasks = openTasks.filter((t) => t.startDate <= today).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const upcoming = openTasks.filter((t) => t.dueDate >= today).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 6);
  const overdue = openTasks.filter(isOverdue);
  const soonLimit = ymd(addDays(new Date(), 3));
  const dueSoon = openTasks.filter((t) => !isOverdue(t) && t.dueDate <= soonLimit);

  // "Việc cần làm hôm nay"
  const actions = [];
  if (overdue.length) actions.push({ icon: AlertTriangle, tone: "rose", text: `Xử lý ${overdue.length} công việc đã quá hạn`, badge: overdue.length, cta: "Xem", onClick: () => go("tasks") });
  if (dueSoon.length) actions.push({ icon: CalendarClock, tone: "amber", text: `Hoàn thành ${dueSoon.length} công việc sắp đến hạn`, badge: dueSoon.length, cta: "Xem", onClick: () => go("tasks") });
  actions.push({ icon: CalendarDays, tone: "indigo", text: "Cập nhật lịch làm việc nếu có thay đổi", cta: "Cập nhật", onClick: () => setEditDate(today) });
  if (openTasks.length) actions.push({ icon: ListChecks, tone: "slate", text: `Kiểm tra ${openTasks.length} việc được giao cho nhóm`, cta: "Xem", onClick: () => go("tasks") });
  else actions.push({ icon: CheckCircle2, tone: "emerald", text: "🎉 Không có công việc cần xử lý hôm nay", done: true });

  const TaskRow = ({ t }) => {
    const e = empById(t.assigneeId); const over = isOverdue(t);
    return (
      <div className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
        <Avatar emp={e} size={30} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-800 truncate">{t.name}</p>
          <p className="text-xs text-slate-400 truncate">{e?.name} · hạn {fmtShort(t.dueDate)}{over && <span className="text-rose-500 font-medium"> · quá hạn</span>}</p>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button title="Xem" onClick={() => openTask(t)} className="p-1.5 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"><Eye size={15} /></button>
          <button title="Chỉnh sửa" onClick={() => openTask(t)} className="p-1.5 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"><Pencil size={15} /></button>
          <button title="Hoàn thành" onClick={() => complete(t)} className="p-1.5 rounded-md text-emerald-600 hover:bg-emerald-50"><CheckCircle2 size={17} /></button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Title + CTA bar (Priority 1) */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Xin chào, đây là việc của nhóm hôm nay</h2>
            <p className="text-sm text-slate-400 mt-0.5">{WD_FULL[new Date().getDay()]}, {fmtDate(today)}</p>
          </div>
          <div className="flex gap-2.5">
            <Button size="lg" onClick={() => setEditDate(today)} className="shadow-sm"><Plus size={18} />Cập nhật lịch</Button>
            <Button size="lg" onClick={openCreateTask} className="shadow-sm"><Plus size={18} />Tạo công việc</Button>
          </div>
        </div>
      </div>

      {/* Việc cần làm hôm nay (Priority 1) */}
      <Card className="border-indigo-200 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 bg-indigo-50/70 border-b border-indigo-100">
          <span className="text-base">🎯</span>
          <h3 className="font-bold text-slate-900">Việc cần làm hôm nay</h3>
        </div>
        <div>
          {actions.map((a, i) => { const I = a.icon; const tn = ACTION_TONE[a.tone]; return (
            <div key={i} className="flex items-center gap-3 px-4 py-3 border-t border-slate-100 first:border-t-0">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${tn.bg} ${tn.ic}`}><I size={16} /></div>
              <span className="flex-1 text-sm font-medium text-slate-700">{a.text}</span>
              {a.badge && <span className={`text-xs font-bold rounded-full px-2 py-0.5 ${tn.bg} ${tn.ic}`}>{a.badge}</span>}
              {!a.done && <Button size="sm" variant={a.cta === "Cập nhật" ? "primary" : "subtle"} onClick={a.onClick}>{a.cta}</Button>}
            </div>); })}
        </div>
      </Card>

      {/* Tasks (Priority 2) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <SectionHead icon={ListChecks} title="Công việc hôm nay"
            action={<button className="text-sm text-indigo-600 hover:underline font-medium" onClick={() => go("tasks")}>Tất cả</button>} />
          <div className="divide-y divide-slate-100">
            {todaysTasks.length === 0
              ? <div className="px-4 py-8 text-center"><p className="text-2xl mb-1">🎉</p><p className="text-sm text-slate-500">Không có công việc cần xử lý hôm nay</p></div>
              : todaysTasks.map((t) => <TaskRow key={t.id} t={t} />)}
          </div>
        </Card>

        <Card>
          <SectionHead icon={CalendarClock} color="text-amber-500" title="Việc sắp đến hạn"
            action={<button className="text-sm text-indigo-600 hover:underline font-medium" onClick={() => go("tasks")}>Tất cả</button>} />
          <div className="divide-y divide-slate-100">
            {upcoming.length === 0
              ? <div className="px-4 py-8 text-center"><p className="text-2xl mb-1">🎉</p><p className="text-sm text-slate-500">Không có việc sắp đến hạn</p></div>
              : upcoming.map((t) => { const e = empById(t.assigneeId); const over = isOverdue(t); return (
                <div key={t.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                  <div className={`text-center shrink-0 w-11 ${over ? "text-rose-600" : "text-slate-500"}`}>
                    <p className="text-[11px] leading-none">{WD[parseYmd(t.dueDate).getDay()]}</p>
                    <p className="text-sm font-bold">{fmtShort(t.dueDate)}</p>
                  </div>
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium text-slate-800 truncate">{t.name}</p><p className="text-xs text-slate-400 truncate">{e?.name}</p></div>
                  <PriorityBadge p={t.priority} />
                  <button title="Hoàn thành" onClick={() => complete(t)} className="p-1.5 rounded-md text-emerald-600 hover:bg-emerald-50 shrink-0"><CheckCircle2 size={17} /></button>
                </div>); })}
          </div>
        </Card>
      </div>

      {/* Team status + week (Priority 3, secondary) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-4 lg:col-span-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Tình hình nhóm hôm nay</p>
          <div className="space-y-3">
            <div>
              <div className="flex items-center gap-1.5 mb-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500" /><span className="text-xs font-medium text-slate-500">Đang làm ({working.length})</span></div>
              <div className="flex flex-wrap gap-1.5">
                {working.length === 0 ? <span className="text-xs text-slate-300">Chưa có ai</span> : working.map((w) => <span key={w.emp.id} className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-full pl-1 pr-2.5 py-0.5"><Avatar emp={w.emp} size={20} /><span className="text-xs text-slate-600">{w.emp.name.split(" ").slice(-1)[0]}</span></span>)}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5 mb-1.5"><span className="w-2 h-2 rounded-full bg-slate-400" /><span className="text-xs font-medium text-slate-500">Đang nghỉ ({off.length})</span></div>
              <div className="flex flex-wrap gap-1.5">
                {off.length === 0 ? <span className="text-xs text-slate-300">Không có</span> : off.map((w) => <span key={w.emp.id} className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-full pl-1 pr-2.5 py-0.5"><Avatar emp={w.emp} size={20} /><span className="text-xs text-slate-600">{w.emp.name.split(" ").slice(-1)[0]}</span></span>)}
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Lịch tuần này</p>
            <button className="text-xs text-indigo-600 hover:underline font-medium" onClick={() => go("schedule")}>Mở lịch</button>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {weekDays.map((d) => {
              const ds = ymd(d); const isToday = ds === today;
              const workers = employees.filter((e) => isWork(statusFor(schedules, e.id, ds)));
              return (
                <button key={ds} onClick={() => setEditDate(ds)} className={`text-left rounded-lg border p-2 hover:border-indigo-300 transition-colors ${isToday ? "border-indigo-300 bg-indigo-50/40" : "border-slate-200"}`}>
                  <p className={`text-xs font-semibold ${isToday ? "text-indigo-600" : "text-slate-600"}`}>{WD[d.getDay()]}</p>
                  <p className="text-[10px] text-slate-400 mb-1.5">{fmtShort(ds)}</p>
                  {workers.length === 0 ? <p className="text-[11px] text-slate-300">Nghỉ</p> : workers.map((e) => <p key={e.id} className="text-[11px] text-slate-600 truncate">{e.name.split(" ").slice(-1)[0]}</p>)}
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      <DayEditor date={editDate} onClose={() => setEditDate(null)} />
      <TaskModal2 open={taskOpen} editing={taskEditing} onClose={() => setTaskOpen(false)} onDelete={(t) => { setTaskOpen(false); setConfirmDel(t); }} />
      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)} title="Xóa công việc" width="max-w-md"
        footer={<><Button variant="outline" onClick={() => setConfirmDel(null)}>Hủy</Button>
          <Button variant="danger" onClick={() => { deleteTask(confirmDel.id); toast("Đã xóa công việc."); setConfirmDel(null); }}><Trash2 size={16} />Xóa</Button></>}>
        <p className="text-sm text-slate-600">Xóa công việc <b>{confirmDel?.name}</b>? Hành động không thể hoàn tác.</p>
      </Modal>
    </div>
  );
}

/* =========================================================================
   TEAM CALENDAR  (Monthly + Weekly)
   ========================================================================= */
function DayDetailModal({ open, onClose, date, empFilter = () => true }) {
  const { employees, schedules } = useStore();
  if (!date) return null;
  const rows = employees.filter(empFilter).map((e) => ({ emp: e, type: statusFor(schedules, e.id, date) }));
  const counts = TYPE_ORDER.reduce((a, t) => ({ ...a, [t]: rows.filter((r) => r.type === t).length }), {});
  return (
    <Modal open={open} onClose={onClose} title={`Lịch ngày ${fmtDate(date)}`} width="max-w-xl"
      footer={<Button variant="outline" onClick={onClose}>Đóng</Button>}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        {TYPE_ORDER.map((t) => (
          <div key={t} className="rounded-lg border border-slate-200 px-3 py-2.5 flex flex-col" style={{ background: TYPE_META[t].soft }}>
            <span className="text-lg font-bold text-slate-800 leading-none">{counts[t]}</span>
            <span className="text-xs text-slate-500 mt-1">{TYPE_META[t].label}</span>
          </div>
        ))}
      </div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">Chi tiết theo nhân viên</p>
      <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
        {rows.map((r) => (
          <div key={r.emp.id} className="flex items-center gap-3 px-3 py-2">
            <Avatar emp={r.emp} size={30} />
            <div className="flex-1 min-w-0"><span className="text-sm text-slate-700">{r.emp.name}</span><span className="text-xs text-slate-400 ml-2">{r.emp.department}</span></div>
            {r.type ? <TypeBadge type={r.type} /> : <span className="text-xs text-slate-300">Chưa có lịch</span>}
          </div>
        ))}
        {rows.length === 0 && <div className="px-3 py-6 text-center text-sm text-slate-400">Không có nhân viên phù hợp bộ lọc.</div>}
      </div>
    </Modal>
  );
}

function MonthView({ cursor, onPickDate, empFilter = () => true }) {
  const { employees, schedules } = useStore();
  const visIds = new Set(employees.filter(empFilter).map((e) => e.id));
  const visCount = visIds.size || 1;
  const leaveThreshold = Math.max(3, Math.ceil(visCount * 0.25));
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const gridStart = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const today = todayStr();

  return (
    <div>
      <div className="grid grid-cols-7 text-center text-xs font-semibold text-slate-500 border-b border-slate-200">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => <div key={d} className="py-2">{d}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((d, i) => {
          const ds = ymd(d);
          const inMonth = d.getMonth() === cursor.getMonth();
          const dayScheds = schedules.filter((s) => s.date === ds && visIds.has(s.employeeId));
          const counts = TYPE_ORDER.map((t) => ({ t, n: dayScheds.filter((s) => s.type === t).length })).filter((x) => x.n > 0);
          const leaveN = dayScheds.filter((s) => s.type === "leave" || s.type === "half_leave").length;
          const highLeave = leaveN >= leaveThreshold;
          const isToday = ds === today;
          return (
            <button key={i} onClick={() => onPickDate(ds)}
              className={`relative text-left min-h-[96px] border-b border-r border-slate-100 p-2 hover:bg-indigo-50/60 transition-colors ${highLeave ? "bg-rose-50/70" : inMonth ? "bg-white" : "bg-slate-50/60"}`}>
              {highLeave && <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 text-[10px] font-semibold text-rose-600 bg-rose-100 rounded-full px-1.5 py-0.5"><Plane size={9} />{leaveN}</span>}
              <div className="flex items-center justify-between mb-1">
                <span className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full ${isToday ? "bg-indigo-600 text-white" : inMonth ? "text-slate-700" : "text-slate-300"}`}>{d.getDate()}</span>
              </div>
              <div className="space-y-1">
                {counts.map((c) => (
                  <div key={c.t} className="flex items-center gap-1 text-[11px] text-slate-600">
                    <span className={`w-1.5 h-1.5 rounded-full ${TYPE_META[c.t].dot}`} />
                    <span>{c.n} {TYPE_META[c.t].short}</span>
                  </div>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function WeekView({ cursor, onPickDate, empFilter = () => true }) {
  const { employees, schedules } = useStore();
  const vis = employees.filter(empFilter);
  const ws = startOfWeek(cursor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const today = todayStr();
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse min-w-[760px]">
        <thead>
          <tr className="text-xs text-slate-500">
            <th className="sticky left-0 bg-white text-left font-semibold px-3 py-2 border-b border-slate-200 w-48">Thành viên</th>
            {days.map((d, i) => (
              <th key={i} className={`text-center font-semibold px-2 py-2 border-b border-slate-200 ${ymd(d) === today ? "text-indigo-600" : ""}`}>
                {WD[d.getDay()]}<br /><span className="font-normal">{pad(d.getDate())}/{pad(d.getMonth() + 1)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {vis.map((e) => (
            <tr key={e.id} className="hover:bg-slate-50">
              <td className="sticky left-0 bg-white px-3 py-2 border-b border-slate-100">
                <div className="flex items-center gap-2"><Avatar emp={e} size={26} /><span className="text-sm text-slate-700 truncate">{e.name}</span></div>
              </td>
              {days.map((d, i) => {
                const t = statusFor(schedules, e.id, ymd(d));
                return (
                  <td key={i} className="px-1.5 py-1.5 border-b border-slate-100 text-center">
                    {t ? (
                      <button onClick={() => onPickDate(ymd(d))} title={TYPE_META[t].label}
                        className="w-full rounded-md text-[11px] font-medium px-1 py-1 border"
                        style={{ background: TYPE_META[t].soft, color: TYPE_META[t].solid, borderColor: TYPE_META[t].solid + "55" }}>
                        {TYPE_META[t].short}
                      </button>
                    ) : <span className="text-slate-200">·</span>}
                  </td>
                );
              })}
            </tr>
          ))}
          {vis.length === 0 && <tr><td colSpan={8} className="text-center text-sm text-slate-400 py-8">Không có nhân viên phù hợp bộ lọc.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function TeamCalendar() {
  const { departments } = useStore();
  const [view, setView] = useState("month");
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; });
  const [detailDate, setDetailDate] = useState(null);
  const [dept, setDept] = useState("all");
  const [q, setQ] = useState("");

  const empFilter = useCallback((e) =>
    (dept === "all" || e.department === dept) &&
    (!q || e.name.toLowerCase().includes(q.toLowerCase())), [dept, q]);

  const move = (dir) => setCursor((c) => view === "month"
    ? new Date(c.getFullYear(), c.getMonth() + dir, 1)
    : addDays(c, dir * 7));

  const ws = startOfWeek(cursor);
  const we = addDays(ws, 6);
  const title = view === "month" ? monthLabel(cursor)
    : `${pad(ws.getDate())}/${pad(ws.getMonth() + 1)} - ${pad(we.getDate())}/${pad(we.getMonth() + 1)}/${we.getFullYear()}`;

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm thành viên trong lịch..." className={`${inputCls} pl-9`} />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={16} className="text-slate-400" />
          <Select value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="all">Tất cả phòng ban</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
        </div>
        <div className="hidden lg:flex items-center gap-3">
          {TYPE_ORDER.map((t) => (
            <span key={t} className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className={`w-2.5 h-2.5 rounded-full ${TYPE_META[t].dot}`} />{TYPE_META[t].label}
            </span>
          ))}
        </div>
      </Card>

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => move(-1)}><ChevronLeft size={16} /></Button>
            <span className="font-semibold text-slate-800 min-w-[180px] text-center">{title}</span>
            <Button variant="outline" size="icon" onClick={() => move(1)}><ChevronRight size={16} /></Button>
            <Button variant="ghost" size="sm" onClick={() => { const d = new Date(); d.setHours(0, 0, 0, 0); setCursor(d); }}>Hôm nay</Button>
          </div>
          <Segmented options={[["month", "Tháng"], ["week", "Tuần"]]} value={view} onChange={setView} />
        </div>
        <div className="p-2 sm:p-3">
          {view === "month"
            ? <MonthView cursor={cursor} onPickDate={setDetailDate} empFilter={empFilter} />
            : <WeekView cursor={cursor} onPickDate={setDetailDate} empFilter={empFilter} />}
        </div>
        <div className="px-5 py-2.5 border-t border-slate-100 text-xs text-slate-400 flex items-center gap-1.5">
          <Plane size={12} className="text-rose-500" />Ngày được tô đỏ là ngày có số người nghỉ cao, cần lưu ý điều phối.
        </div>
      </Card>
      <DayDetailModal open={!!detailDate} date={detailDate} empFilter={empFilter} onClose={() => setDetailDate(null)} />
    </div>
  );
}

/* =========================================================================
   SCHEDULE MANAGEMENT
   ========================================================================= */
const emptySchedule = () => ({ employeeId: "", date: todayStr(), type: "office", notes: "" });

function ScheduleModal({ open, onClose, editing }) {
  const { employees, saveSchedule, toast } = useStore();
  const [form, setForm] = useState(emptySchedule());
  const [err, setErr] = useState("");
  useEffect(() => { if (open) { setForm(editing ? { ...editing } : emptySchedule()); setErr(""); } }, [open, editing]);

  const submit = () => {
    const res = saveSchedule({ employeeId: form.employeeId, date: form.date, type: form.type, notes: form.notes }, editing?.id);
    if (!res.ok) { setErr(res.msg); return; }
    toast(editing ? "Đã cập nhật lịch làm việc." : "Đã tạo lịch làm việc.");
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? "Sửa lịch làm việc" : "Tạo lịch làm việc"}
      footer={<><Button variant="outline" onClick={onClose}>Hủy</Button><Button onClick={submit}><Check size={16} />Lưu</Button></>}>
      <div className="space-y-4">
        {err && <div className="flex items-start gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"><AlertCircle size={16} className="mt-0.5" />{err}</div>}
        <Field label="Nhân viên" required>
          <Select value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
            <option value="">Chọn nhân viên</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.department}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Ngày" required>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Hình thức làm việc" required>
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {TYPE_ORDER.map((t) => <option key={t} value={t}>{TYPE_META[t].label}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Ghi chú">
          <Textarea value={form.notes} placeholder="Ghi chú thêm (không bắt buộc)" onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

function BulkScheduleModal({ open, onClose }) {
  const { employees, departments, bulkCreateSchedule, toast } = useStore();
  const [date, setDate] = useState(todayStr());
  const [type, setType] = useState("office");
  const [notes, setNotes] = useState("");
  const [overwrite, setOverwrite] = useState(false);
  const [picked, setPicked] = useState([]);
  const [dept, setDept] = useState("all");
  const [err, setErr] = useState("");
  useEffect(() => { if (open) { setDate(todayStr()); setType("office"); setNotes(""); setOverwrite(false); setPicked([]); setDept("all"); setErr(""); } }, [open]);

  const visible = employees.filter((e) => dept === "all" || e.department === dept);
  const toggle = (id) => setPicked((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  const allVisiblePicked = visible.length > 0 && visible.every((e) => picked.includes(e.id));
  const toggleAll = () => setPicked(allVisiblePicked ? picked.filter((id) => !visible.some((e) => e.id === id)) : [...new Set([...picked, ...visible.map((e) => e.id)])]);

  const submit = () => {
    const res = bulkCreateSchedule({ employeeIds: picked, date, type, notes, overwrite });
    if (!res.ok) { setErr(res.msg); return; }
    toast(`Đã tạo ${res.created} lịch${res.skipped ? `, bỏ qua ${res.skipped} (đã có lịch · BR-001)` : ""}.`);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Tạo lịch hàng loạt" width="max-w-2xl"
      footer={<><Button variant="outline" onClick={onClose}>Hủy</Button>
        <Button onClick={submit} disabled={!picked.length}><Layers size={16} />Tạo cho {picked.length} người</Button></>}>
      <div className="space-y-4">
        {err && <div className="flex items-start gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"><AlertCircle size={16} className="mt-0.5" />{err}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Ngày áp dụng" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Hình thức làm việc" required>
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              {TYPE_ORDER.map((t) => <option key={t} value={t}>{TYPE_META[t].label}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Ghi chú chung">
          <Input value={notes} placeholder="Áp dụng cho tất cả nhân viên được chọn" onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-700">Chọn nhân viên <span className="text-rose-500">*</span> <span className="text-slate-400 font-normal">({picked.length} đã chọn)</span></span>
            <div className="flex items-center gap-2">
              <Select value={dept} onChange={(e) => setDept(e.target.value)}>
                <option value="all">Tất cả phòng ban</option>
                {departments.map((d) => <option key={d} value={d}>{d}</option>)}
              </Select>
              <Button variant="subtle" size="sm" onClick={toggleAll}>{allVisiblePicked ? "Bỏ chọn" : "Chọn tất cả"}</Button>
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
            {visible.map((e) => {
              const on = picked.includes(e.id);
              return (
                <button key={e.id} onClick={() => toggle(e.id)} className={`w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-slate-50 ${on ? "bg-indigo-50/60" : ""}`}>
                  <span className={`w-4 h-4 rounded border flex items-center justify-center ${on ? "bg-indigo-600 border-indigo-600" : "border-slate-300"}`}>{on && <Check size={12} className="text-white" />}</span>
                  <Avatar emp={e} size={28} />
                  <span className="text-sm text-slate-700 flex-1">{e.name}</span>
                  <span className="text-xs text-slate-400">{e.department}</span>
                </button>
              );
            })}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
          <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-400" />
          Ghi đè nếu nhân viên đã có lịch trong ngày (nếu không, sẽ bỏ qua theo BR-001)
        </label>
      </div>
    </Modal>
  );
}

function ScheduleManagement() {
  const { employees, schedules, departments, deleteSchedule, toast } = useStore();
  const [modal, setModal] = useState(false);
  const [bulkModal, setBulkModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState("");
  const [fType, setFType] = useState("all");
  const [fEmp, setFEmp] = useState("all");
  const [fDept, setFDept] = useState("all");
  const [fRange, setFRange] = useState("all");
  const [confirm, setConfirm] = useState(null);

  const empById = (id) => employees.find((e) => e.id === id);
  const bounds = rangeBounds(fRange);
  const rows = useMemo(() => {
    return schedules
      .filter((s) => fType === "all" || s.type === fType)
      .filter((s) => fEmp === "all" || s.employeeId === fEmp)
      .filter((s) => { const e = empById(s.employeeId); return fDept === "all" || e.department === fDept; })
      .filter((s) => inRange(s.date, bounds))
      .filter((s) => { const e = empById(s.employeeId); return !q || e.name.toLowerCase().includes(q.toLowerCase()) || s.date.includes(q); })
      .sort((a, b) => b.date.localeCompare(a.date) || empById(a.employeeId).name.localeCompare(empById(b.employeeId).name));
  }, [schedules, q, fType, fEmp, fDept, fRange]);

  const openEdit = (s) => {
    if (isPast(s.date)) { toast("BR-003 · Không thể sửa lịch trong quá khứ.", "error"); return; }
    setEditing(s); setModal(true);
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên nhân viên hoặc ngày..."
              className={`${inputCls} pl-9`} />
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setBulkModal(true)}><Layers size={16} />Tạo hàng loạt</Button>
            <Button onClick={() => { setEditing(null); setModal(true); }}><Plus size={16} />Tạo lịch</Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Filter size={16} className="text-slate-400" />
          <Select value={fDept} onChange={(e) => setFDept(e.target.value)}>
            <option value="all">Tất cả phòng ban</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
          <Select value={fEmp} onChange={(e) => setFEmp(e.target.value)}>
            <option value="all">Tất cả nhân viên</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
          <Select value={fType} onChange={(e) => setFType(e.target.value)}>
            <option value="all">Tất cả hình thức</option>
            {TYPE_ORDER.map((t) => <option key={t} value={t}>{TYPE_META[t].label}</option>)}
          </Select>
          <div className="ml-auto"><Segmented size="sm" options={QUICK_RANGE_OPTS} value={fRange} onChange={setFRange} /></div>
        </div>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[680px]">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200 bg-slate-50">
                <th className="px-5 py-3 font-semibold">Nhân viên</th>
                <th className="px-4 py-3 font-semibold">Ngày</th>
                <th className="px-4 py-3 font-semibold">Hình thức</th>
                <th className="px-4 py-3 font-semibold">Ghi chú</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((s) => { const e = empById(s.employeeId); const past = isPast(s.date); return (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2.5"><Avatar emp={e} size={30} />
                      <div><p className="font-medium text-slate-800">{e.name}</p><p className="text-xs text-slate-400">{e.department}</p></div></div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{fmtDate(s.date)}{past && <span className="ml-2 text-[10px] text-slate-400">(đã qua)</span>}</td>
                  <td className="px-4 py-3"><TypeBadge type={s.type} /></td>
                  <td className="px-4 py-3 text-slate-500 max-w-[200px] truncate">{s.notes || "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(s)} disabled={past} title={past ? "Lịch quá khứ không thể sửa" : "Sửa"}><Pencil size={15} /></Button>
                      <Button variant="ghost" size="icon" onClick={() => setConfirm(s)} title="Xóa"><Trash2 size={15} className="text-rose-500" /></Button>
                    </div>
                  </td>
                </tr>); })}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <EmptyState icon={ClipboardList} title="Không có lịch phù hợp" desc="Thử đổi bộ lọc, hoặc tạo lịch làm việc mới." action={<Button onClick={() => { setEditing(null); setModal(true); }}><Plus size={16} />Tạo lịch</Button>} />}
      </Card>

      <ScheduleModal open={modal} editing={editing} onClose={() => setModal(false)} />
      <BulkScheduleModal open={bulkModal} onClose={() => setBulkModal(false)} />
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Xóa lịch làm việc" width="max-w-md"
        footer={<><Button variant="outline" onClick={() => setConfirm(null)}>Hủy</Button>
          <Button variant="danger" onClick={() => { deleteSchedule(confirm.id); toast("Đã xóa lịch làm việc."); setConfirm(null); }}><Trash2 size={16} />Xóa</Button></>}>
        <p className="text-sm text-slate-600">Bạn chắc chắn muốn xóa lịch này? Hành động không thể hoàn tác.</p>
      </Modal>
    </div>
  );
}

/* =========================================================================
   LEAVE REQUESTS
   ========================================================================= */
function LeaveModal({ open, onClose }) {
  const { employees, currentUser, isManager, createLeave, toast } = useStore();
  const [form, setForm] = useState({ employeeId: "", date: todayStr(), leaveType: "annual", reason: "" });
  const [err, setErr] = useState("");
  useEffect(() => { if (open) { setForm({ employeeId: isManager ? "" : currentUser.id, date: todayStr(), leaveType: "annual", reason: "" }); setErr(""); } }, [open]);

  const submit = () => {
    const res = createLeave(form);
    if (!res.ok) { setErr(res.msg); return; }
    toast("Đã gửi đơn nghỉ phép.");
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Tạo đơn nghỉ phép"
      footer={<><Button variant="outline" onClick={onClose}>Hủy</Button><Button onClick={submit}><Check size={16} />Gửi đơn</Button></>}>
      <div className="space-y-4">
        {err && <div className="flex items-start gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"><AlertCircle size={16} className="mt-0.5" />{err}</div>}
        <Field label="Nhân viên" required>
          <Select value={form.employeeId} disabled={!isManager} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
            <option value="">Chọn nhân viên</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Ngày nghỉ" required>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Loại nghỉ phép" required>
            <Select value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })}>
              {Object.entries(LEAVE_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Lý do" required>
          <Textarea value={form.reason} placeholder="Nhập lý do xin nghỉ..." onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

function RejectModal({ leave, onClose, onConfirm }) {
  const [reason, setReason] = useState("");
  useEffect(() => { setReason(""); }, [leave]);
  if (!leave) return null;
  return (
    <Modal open={!!leave} onClose={onClose} title="Từ chối đơn nghỉ phép" width="max-w-md"
      footer={<><Button variant="outline" onClick={onClose}>Hủy</Button>
        <Button variant="danger" disabled={!reason.trim()} onClick={() => onConfirm(reason.trim())}><X size={16} />Xác nhận từ chối</Button></>}>
      <Field label="Lý do từ chối" required hint="Lý do sẽ được hiển thị cho nhân viên.">
        <Textarea value={reason} placeholder="Ví dụ: Trùng lịch dự án, đề nghị dời ngày..." onChange={(e) => setReason(e.target.value)} />
      </Field>
    </Modal>
  );
}

function LeaveHistoryModal({ leave, emp, onClose }) {
  if (!leave) return null;
  const steps = [
    { icon: FileText, color: "#6366f1", title: "Tạo đơn", who: emp.name, when: leave.createdAt, body: `${LEAVE_TYPE[leave.leaveType]} · nghỉ ngày ${fmtShort(leave.date)}` },
  ];
  if (leave.reason) steps.push({ icon: MessageSquare, color: "#94a3b8", title: "Lý do xin nghỉ", who: emp.name, when: leave.createdAt, body: leave.reason });
  if (leave.status === "approved") steps.push({ icon: CheckCheck, color: "#10b981", title: "Đã duyệt", who: leave.approverName, when: leave.decidedAt, body: "Lịch làm việc đã tự động cập nhật (BR-002)." });
  if (leave.status === "rejected") steps.push({ icon: XCircle, color: "#f43f5e", title: "Từ chối", who: leave.approverName, when: leave.decidedAt, body: leave.rejectionReason || "Không có lý do." });
  return (
    <Modal open={!!leave} onClose={onClose} title="Lịch sử phê duyệt" width="max-w-md"
      footer={<Button variant="outline" onClick={onClose}>Đóng</Button>}>
      <div className="flex items-center gap-3 mb-4 pb-4 border-b border-slate-100">
        <Avatar emp={emp} size={40} />
        <div><p className="font-medium text-slate-800">{emp.name}</p><p className="text-xs text-slate-400">{emp.department}</p></div>
        <div className="ml-auto"><Badge className={LEAVE_STATUS[leave.status].chip}>{LEAVE_STATUS[leave.status].label}</Badge></div>
      </div>
      <div className="space-y-0">
        {steps.map((s, i) => { const I = s.icon; const last = i === steps.length - 1; return (
          <div key={i} className="flex gap-3">
            <div className="flex flex-col items-center">
              <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: s.color + "1a", color: s.color }}><I size={15} /></div>
              {!last && <div className="w-px flex-1 bg-slate-200 my-1" />}
            </div>
            <div className={`pb-5 ${last ? "" : ""}`}>
              <p className="text-sm font-medium text-slate-800">{s.title}</p>
              <p className="text-xs text-slate-400 mt-0.5">{s.who || "—"}{s.when ? ` · ${fmtShort(s.when)}` : ""}</p>
              <p className="text-sm text-slate-600 mt-1">{s.body}</p>
            </div>
          </div>); })}
      </div>
    </Modal>
  );
}

function LeaveRequests() {
  const { employees, leaves, setLeaveStatus, deleteLeave, isManager, toast } = useStore();
  const [modal, setModal] = useState(false);
  const [fStatus, setFStatus] = useState("all");
  const [rejecting, setRejecting] = useState(null);
  const [history, setHistory] = useState(null);
  const empById = (id) => employees.find((e) => e.id === id);

  const counts = { pending: leaves.filter((l) => l.status === "pending").length, approved: leaves.filter((l) => l.status === "approved").length, rejected: leaves.filter((l) => l.status === "rejected").length };

  const rows = useMemo(() => leaves
    .filter((l) => fStatus === "all" || l.status === fStatus)
    .slice().sort((a, b) => (b.status === "pending") - (a.status === "pending") || b.date.localeCompare(a.date)),
    [leaves, fStatus]);

  const approve = (id) => { setLeaveStatus(id, "approved"); toast("Đã duyệt đơn · lịch tự động cập nhật (BR-002)."); };
  const confirmReject = (reason) => { setLeaveStatus(rejecting.id, "rejected", { rejectionReason: reason }); toast("Đã từ chối đơn."); setRejecting(null); };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        <Kpi icon={CalendarClock} label="Chờ duyệt" value={counts.pending} accent="#f59e0b" />
        <Kpi icon={CheckCheck} label="Đã duyệt" value={counts.approved} accent="#10b981" />
        <Kpi icon={XCircle} label="Từ chối" value={counts.rejected} accent="#f43f5e" />
      </div>

      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Filter size={16} className="text-slate-400" />
          <Select value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
            <option value="all">Tất cả trạng thái</option>
            {Object.entries(LEAVE_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
        </div>
        <Button onClick={() => setModal(true)}><Plus size={16} />Tạo đơn nghỉ</Button>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[860px]">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200 bg-slate-50">
                <th className="px-5 py-3 font-semibold">Nhân viên</th>
                <th className="px-4 py-3 font-semibold">Ngày nghỉ</th>
                <th className="px-4 py-3 font-semibold">Loại</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold">Người duyệt / Ghi chú</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((l) => { const e = empById(l.employeeId); return (
                <tr key={l.id} className="hover:bg-slate-50 align-top">
                  <td className="px-5 py-3"><div className="flex items-center gap-2.5"><Avatar emp={e} size={30} /><div><p className="font-medium text-slate-800">{e.name}</p><p className="text-xs text-slate-400">{e.department}</p></div></div></td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{fmtDate(l.date)}</td>
                  <td className="px-4 py-3 text-slate-600">{LEAVE_TYPE[l.leaveType]}</td>
                  <td className="px-4 py-3"><Badge className={LEAVE_STATUS[l.status].chip}>{LEAVE_STATUS[l.status].label}</Badge></td>
                  <td className="px-4 py-3 max-w-[240px]">
                    {l.status === "pending" && <span className="text-xs text-slate-400">Đang chờ xử lý</span>}
                    {l.status === "approved" && <div className="text-xs text-slate-600"><span className="flex items-center gap-1 text-emerald-600 font-medium"><UserCheck size={12} />{l.approverName}</span><span className="text-slate-400">Duyệt ngày {fmtShort(l.decidedAt)}</span></div>}
                    {l.status === "rejected" && <div className="text-xs"><span className="flex items-center gap-1 text-rose-600 font-medium"><UserCheck size={12} />{l.approverName}</span><span className="text-slate-500 block truncate" title={l.rejectionReason}>Lý do: {l.rejectionReason}</span></div>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {isManager && l.status === "pending" ? (
                        <>
                          <Button size="sm" variant="success" onClick={() => approve(l.id)}><Check size={14} />Duyệt</Button>
                          <Button size="sm" variant="outline" onClick={() => setRejecting(l)}><X size={14} />Từ chối</Button>
                        </>
                      ) : (
                        <>
                          <Button variant="ghost" size="icon" onClick={() => setHistory(l)} title="Lịch sử phê duyệt"><History size={15} /></Button>
                          <Button variant="ghost" size="icon" onClick={() => { deleteLeave(l.id); toast("Đã xóa đơn."); }} title="Xóa"><Trash2 size={15} className="text-rose-500" /></Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>); })}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <EmptyState icon={FileText} title="Không có đơn phù hợp" desc="Tạo đơn nghỉ phép mới, hoặc đổi bộ lọc trạng thái." action={<Button onClick={() => setModal(true)}><Plus size={16} />Tạo đơn nghỉ</Button>} />}
      </Card>

      {!isManager && <p className="text-xs text-slate-400 flex items-center gap-1.5"><ShieldCheck size={14} />Chỉ quản lý mới có quyền duyệt / từ chối đơn. Chuyển vai trò ở góc trên bên phải để duyệt.</p>}
      <LeaveModal open={modal} onClose={() => setModal(false)} />
      <RejectModal leave={rejecting} onClose={() => setRejecting(null)} onConfirm={confirmReject} />
      {history && <LeaveHistoryModal leave={history} emp={empById(history.employeeId)} onClose={() => setHistory(null)} />}
    </div>
  );
}

/* =========================================================================
   TEAM AVAILABILITY BOARD
   ========================================================================= */
function Availability() {
  const { employees, schedules } = useStore();
  const today = todayStr();
  const [q, setQ] = useState("");
  const [fType, setFType] = useState("all");

  const rows = employees.map((e) => ({ emp: e, type: statusFor(schedules, e.id, today) }))
    .filter((r) => fType === "all" || (fType === "none" ? !r.type : r.type === fType))
    .filter((r) => !q || r.emp.name.toLowerCase().includes(q.toLowerCase()) || r.emp.department.toLowerCase().includes(q.toLowerCase()));

  const availableCount = employees.filter((e) => { const t = statusFor(schedules, e.id, today); return t === "office" || t === "remote"; }).length;

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Tình trạng hôm nay · {fmtDate(today)}</p>
          <p className="text-lg font-semibold text-slate-800"><span className="text-emerald-600">{availableCount}</span> / {employees.length} thành viên sẵn sàng làm việc</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm thành viên..." className={`${inputCls} pl-9 w-48`} />
          </div>
          <Select value={fType} onChange={(e) => setFType(e.target.value)}>
            <option value="all">Tất cả</option>
            {TYPE_ORDER.map((t) => <option key={t} value={t}>{TYPE_META[t].label}</option>)}
            <option value="none">Chưa có lịch</option>
          </Select>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {rows.map((r) => (
          <Card key={r.emp.id} className="p-4 flex items-center gap-3">
            <Avatar emp={r.emp} size={42} />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-slate-800 truncate">{r.emp.name}</p>
              <p className="text-xs text-slate-400">{r.emp.department}{r.emp.role === "manager" && " · Quản lý"}</p>
            </div>
            {r.type ? <TypeBadge type={r.type} /> : <Badge className="bg-slate-50 text-slate-400 border-slate-200">Chưa có lịch</Badge>}
          </Card>
        ))}
      </div>
      {rows.length === 0 && <Card><EmptyState icon={Users} title="Không tìm thấy thành viên" /></Card>}
    </div>
  );
}

/* =========================================================================
   REPORTS
   ========================================================================= */
function Reports() {
  const { employees, schedules } = useStore();
  const now = new Date();
  const monthPrefix = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;

  const perEmp = employees.map((e) => {
    const mine = schedules.filter((s) => s.employeeId === e.id && s.date.startsWith(monthPrefix));
    return {
      name: e.name.split(" ").slice(-1)[0],
      full: e.name,
      office: mine.filter((s) => s.type === "office").length,
      remote: mine.filter((s) => s.type === "remote").length,
      leave: mine.filter((s) => s.type === "leave" || s.type === "half_leave").length,
    };
  });

  const totals = perEmp.reduce((a, r) => ({
    office: a.office + r.office, remote: a.remote + r.remote, leave: a.leave + r.leave,
  }), { office: 0, remote: 0, leave: 0 });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi icon={Building2} label="Tổng ngày làm VP" value={totals.office} accent="#10b981" sub={`${monthLabel(now)}`} />
        <Kpi icon={Home} label="Tổng ngày remote" value={totals.remote} accent="#3b82f6" sub={`${monthLabel(now)}`} />
        <Kpi icon={Plane} label="Tổng ngày nghỉ" value={totals.leave} accent="#f43f5e" sub={`${monthLabel(now)}`} />
        <Kpi icon={UserCheck} label="TB ngày làm/người" value={employees.length ? (totals.office / employees.length).toFixed(1) : 0} accent="#4f46e5" sub="Văn phòng + remote" />
      </div>

      <Card className="p-5">
        <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2"><BarChart3 size={16} className="text-indigo-500" />Thống kê theo nhân viên · {monthLabel(now)}</h3>
        <div style={{ width: "100%", height: 360 }}>
          <ResponsiveContainer>
            <BarChart data={perEmp} margin={{ top: 5, right: 10, left: -10, bottom: 40 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} angle={-35} textAnchor="end" interval={0} height={60} />
              <YAxis tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 12 }}
                labelFormatter={(l, p) => p && p[0] ? p[0].payload.full : l} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="office" name="Văn phòng" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
              <Bar dataKey="remote" name="Remote" stackId="a" fill="#3b82f6" />
              <Bar dataKey="leave" name="Nghỉ" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-semibold text-slate-800">Tổng hợp tháng</h3>
          <Button variant="outline" size="sm" onClick={() => window.print()}><Download size={14} />Xuất / In</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200 bg-slate-50">
                <th className="px-5 py-3 font-semibold">Nhân viên</th>
                <th className="px-4 py-3 font-semibold text-center">Văn phòng</th>
                <th className="px-4 py-3 font-semibold text-center">Remote</th>
                <th className="px-4 py-3 font-semibold text-center">Nghỉ</th>
                <th className="px-4 py-3 font-semibold text-center">Tổng ngày làm</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employees.map((e, i) => { const r = perEmp[i]; return (
                <tr key={e.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3"><div className="flex items-center gap-2.5"><Avatar emp={e} size={28} /><span className="font-medium text-slate-800">{e.name}</span></div></td>
                  <td className="px-4 py-3 text-center text-emerald-600 font-medium">{r.office}</td>
                  <td className="px-4 py-3 text-center text-blue-600 font-medium">{r.remote}</td>
                  <td className="px-4 py-3 text-center text-rose-600 font-medium">{r.leave}</td>
                  <td className="px-4 py-3 text-center font-semibold text-slate-800">{r.office + r.remote}</td>
                </tr>); })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* =========================================================================
   TASK MANAGEMENT
   ========================================================================= */
function PriorityBadge({ p }) {
  const m = PRIORITY_META[p]; if (!m) return null;
  return <Badge className={m.chip}><Flag size={11} />{m.label}</Badge>;
}
function TaskStatusBadge({ s }) {
  const m = TASK_STATUS_META[s]; if (!m) return null;
  return <Badge className={m.chip}>{m.label}</Badge>;
}
function ProgressBar({ value, overdue }) {
  return (
    <div className="flex items-center gap-2 min-w-[110px]">
      <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${value}%`, background: overdue ? "#f43f5e" : value === 100 ? "#10b981" : "#6366f1" }} />
      </div>
      <span className="text-xs text-slate-500 tabular-nums w-9 text-right">{value}%</span>
    </div>
  );
}

const emptyTask = () => ({ name: "", description: "", assigneeId: "", priority: "medium", status: "todo", startDate: todayStr(), dueDate: ymd(addDays(new Date(), 3)), progress: 0 });

function TaskModal({ open, onClose, editing }) {
  const { employees, saveTask, toast } = useStore();
  const [form, setForm] = useState(emptyTask());
  const [err, setErr] = useState("");
  useEffect(() => { if (open) { setForm(editing ? { ...editing } : emptyTask()); setErr(""); } }, [open, editing]);

  const submit = () => {
    const res = saveTask(form, editing?.id);
    if (!res.ok) { setErr(res.msg); return; }
    toast(editing ? "Đã cập nhật công việc." : "Đã tạo công việc mới.");
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? `Sửa công việc · ${editing.code}` : "Tạo công việc"} width="max-w-xl"
      footer={<><Button variant="outline" onClick={onClose}>Hủy</Button><Button onClick={submit}><Check size={16} />Lưu</Button></>}>
      <div className="space-y-4">
        {err && <div className="flex items-start gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"><AlertCircle size={16} className="mt-0.5" />{err}</div>}
        <Field label="Tên công việc" required>
          <Input value={form.name} placeholder="Ví dụ: Rà soát yêu cầu" onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Mô tả">
          <Textarea value={form.description} placeholder="Mô tả chi tiết công việc (không bắt buộc)" onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Người phụ trách" required>
            <Select value={form.assigneeId} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}>
              <option value="">Chọn người phụ trách</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </Select>
          </Field>
          <Field label="Mức ưu tiên" required>
            <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              {PRIORITY_ORDER.map((p) => <option key={p} value={p}>{PRIORITY_META[p].label}</option>)}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Ngày bắt đầu" required>
            <Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          </Field>
          <Field label="Hạn hoàn thành" required hint="Phải sau ngày bắt đầu (BR-006).">
            <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Trạng thái" required>
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {TASK_STATUS_ORDER.map((s) => <option key={s} value={s}>{TASK_STATUS_META[s].label}</option>)}
            </Select>
          </Field>
          <Field label={`Tiến độ: ${form.status === "done" ? 100 : form.progress}%`}>
            <input type="range" min="0" max="100" step="5" disabled={form.status === "done"}
              value={form.status === "done" ? 100 : form.progress}
              onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })}
              className="w-full mt-3 accent-indigo-600" />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function TaskKpis({ tasks }) {
  const total = tasks.length;
  const inProgress = tasks.filter((t) => t.status === "in_progress").length;
  const done = tasks.filter((t) => t.status === "done").length;
  const overdue = tasks.filter(isOverdue).length;
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Kpi icon={ListChecks} label="Tổng công việc" value={total} accent="#4f46e5" />
      <Kpi icon={Activity} label="Đang thực hiện" value={inProgress} accent="#3b82f6" />
      <Kpi icon={CheckCheck} label="Đã hoàn thành" value={done} accent="#10b981" sub={total ? `${Math.round((done / total) * 100)}% tổng việc` : ""} />
      <Kpi icon={AlertTriangle} label="Quá hạn" value={overdue} accent="#f43f5e" sub={overdue ? "Cần xử lý ngay" : "Không có việc trễ"} />
    </div>
  );
}

function WorkloadPanel({ tasks, employees }) {
  const data = employees.map((e) => {
    const mine = tasks.filter((t) => t.assigneeId === e.id);
    return { emp: e, total: mine.length, open: mine.filter((t) => t.status !== "done").length, overdue: mine.filter(isOverdue).length };
  });
  const max = Math.max(1, ...data.map((d) => d.total));
  return (
    <Card>
      <SectionHead icon={Users2} color="text-indigo-500" title="Khối lượng công việc theo thành viên" />
      <div className="p-5 space-y-4">
        {data.map((d) => (
          <div key={d.emp.id} className="flex items-center gap-3">
            <Avatar emp={d.emp} size={34} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium text-slate-800 truncate">{d.emp.name}</span>
                <span className="text-sm text-slate-500"><b className="text-slate-800">{d.total}</b> việc{d.overdue > 0 && <span className="text-rose-600 ml-2">· {d.overdue} trễ</span>}</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${(d.total / max) * 100}%`, background: d.emp.color }} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function TaskManagement() {
  const { tasks, employees, saveTask, setTaskStatus, reopenTask, deleteTask, toast } = useStore();
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [view, setView] = useState("list");
  const [q, setQ] = useState("");
  const [fAssignee, setFAssignee] = useState("all");
  const [fStatus, setFStatus] = useState("all");
  const [fPriority, setFPriority] = useState("all");
  const empById = (id) => employees.find((e) => e.id === id);

  const rows = useMemo(() => tasks
    .filter((t) => fAssignee === "all" || t.assigneeId === fAssignee)
    .filter((t) => fStatus === "all" || t.status === fStatus)
    .filter((t) => fPriority === "all" || t.priority === fPriority)
    .filter((t) => { const e = empById(t.assigneeId); return !q || t.name.toLowerCase().includes(q.toLowerCase()) || t.code.toLowerCase().includes(q.toLowerCase()) || (e && e.name.toLowerCase().includes(q.toLowerCase())); })
    .slice().sort((a, b) => (isOverdue(b) - isOverdue(a)) || (PRIORITY_META[b.priority].rank - PRIORITY_META[a.priority].rank) || a.dueDate.localeCompare(b.dueDate)),
    [tasks, q, fAssignee, fStatus, fPriority]);

  const openEdit = (t) => {
    if (t.status === "done") { toast("BR-007 · Công việc đã hoàn thành. Hãy mở lại để chỉnh sửa.", "error"); return; }
    setEditing(t); setModal(true);
  };

  return (
    <div className="space-y-5">
      <TaskKpis tasks={tasks} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-1"><WorkloadPanel tasks={tasks} employees={employees} /></div>
        <Card className="lg:col-span-2">
          <SectionHead icon={LayoutGrid} color="text-indigo-500" title="Phân bố theo trạng thái" />
          <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {TASK_STATUS_ORDER.map((s) => {
              const n = tasks.filter((t) => t.status === s).length;
              return (
                <div key={s} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center gap-2 mb-2"><span className="w-2.5 h-2.5 rounded-full" style={{ background: TASK_STATUS_META[s].solid }} /><span className="text-xs text-slate-500">{TASK_STATUS_META[s].label}</span></div>
                  <p className="text-2xl font-bold text-slate-900">{n}</p>
                </div>
              );
            })}
          </div>
          <div className="px-5 pb-5">
            <div className="flex h-3 rounded-full overflow-hidden bg-slate-100">
              {TASK_STATUS_ORDER.map((s) => { const n = tasks.filter((t) => t.status === s).length; return n ? <div key={s} style={{ width: `${(n / tasks.length) * 100}%`, background: TASK_STATUS_META[s].solid }} title={`${TASK_STATUS_META[s].label}: ${n}`} /> : null; })}
            </div>
          </div>
        </Card>
      </div>

      {/* Toolbar */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo mã, tên công việc hoặc người phụ trách..." className={`${inputCls} pl-9`} />
          </div>
          <div className="flex items-center gap-2">
            <Segmented size="sm" options={[["list", "Danh sách"], ["board", "Bảng"]]} value={view} onChange={setView} />
            <Button onClick={() => { setEditing(null); setModal(true); }}><Plus size={16} />Tạo công việc</Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Filter size={16} className="text-slate-400" />
          <Select value={fAssignee} onChange={(e) => setFAssignee(e.target.value)}>
            <option value="all">Tất cả người phụ trách</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
          <Select value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
            <option value="all">Tất cả trạng thái</option>
            {TASK_STATUS_ORDER.map((s) => <option key={s} value={s}>{TASK_STATUS_META[s].label}</option>)}
          </Select>
          <Select value={fPriority} onChange={(e) => setFPriority(e.target.value)}>
            <option value="all">Tất cả mức ưu tiên</option>
            {PRIORITY_ORDER.map((p) => <option key={p} value={p}>{PRIORITY_META[p].label}</option>)}
          </Select>
        </div>
      </Card>

      {view === "list" ? (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[920px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200 bg-slate-50">
                  <th className="px-4 py-3 font-semibold">Mã</th>
                  <th className="px-4 py-3 font-semibold">Công việc</th>
                  <th className="px-4 py-3 font-semibold">Phụ trách</th>
                  <th className="px-4 py-3 font-semibold">Ưu tiên</th>
                  <th className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th className="px-4 py-3 font-semibold">Hạn</th>
                  <th className="px-4 py-3 font-semibold">Tiến độ</th>
                  <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((t) => { const e = empById(t.assigneeId); const over = isOverdue(t); return (
                  <tr key={t.id} className={`hover:bg-slate-50 ${over ? "bg-rose-50/40" : ""}`}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{t.code}</td>
                    <td className="px-4 py-3"><p className="font-medium text-slate-800">{t.name}</p>{t.description && <p className="text-xs text-slate-400 max-w-[260px] truncate">{t.description}</p>}</td>
                    <td className="px-4 py-3"><div className="flex items-center gap-2"><Avatar emp={e} size={26} /><span className="text-slate-700">{e?.name}</span></div></td>
                    <td className="px-4 py-3"><PriorityBadge p={t.priority} /></td>
                    <td className="px-4 py-3"><TaskStatusBadge s={t.status} /></td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={over ? "text-rose-600 font-medium flex items-center gap-1" : "text-slate-600"}>{over && <AlertTriangle size={13} />}{fmtShort(t.dueDate)}</span>
                      {over && <span className="block text-[10px] text-rose-500">Quá hạn</span>}
                    </td>
                    <td className="px-4 py-3"><ProgressBar value={t.status === "done" ? 100 : t.progress} overdue={over} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {t.status === "done"
                          ? <Button variant="ghost" size="sm" onClick={() => { reopenTask(t.id); toast("Đã mở lại công việc."); }} title="Mở lại để chỉnh sửa"><History size={14} />Mở lại</Button>
                          : <Button variant="ghost" size="icon" onClick={() => openEdit(t)} title="Sửa"><Pencil size={15} /></Button>}
                        <Button variant="ghost" size="icon" onClick={() => setConfirm(t)} title="Xóa"><Trash2 size={15} className="text-rose-500" /></Button>
                      </div>
                    </td>
                  </tr>); })}
              </tbody>
            </table>
          </div>
          {rows.length === 0 && <EmptyState icon={ListChecks} title="Không có công việc phù hợp" desc="Tạo công việc mới hoặc đổi bộ lọc." action={<Button onClick={() => { setEditing(null); setModal(true); }}><Plus size={16} />Tạo công việc</Button>} />}
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {TASK_STATUS_ORDER.map((s) => {
            const col = rows.filter((t) => t.status === s);
            return (
              <div key={s} className="bg-slate-50 rounded-xl border border-slate-200 flex flex-col">
                <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-200">
                  <span className="flex items-center gap-2 text-sm font-semibold text-slate-700"><span className="w-2.5 h-2.5 rounded-full" style={{ background: TASK_STATUS_META[s].solid }} />{TASK_STATUS_META[s].label}</span>
                  <span className="text-xs text-slate-400">{col.length}</span>
                </div>
                <div className="p-2.5 space-y-2.5 min-h-[80px]">
                  {col.map((t) => { const e = empById(t.assigneeId); const over = isOverdue(t); return (
                    <div key={t.id} className={`bg-white rounded-lg border p-3 shadow-sm ${over ? "border-rose-200" : "border-slate-200"}`}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-mono text-[10px] text-slate-400">{t.code}</span>
                        <PriorityBadge p={t.priority} />
                      </div>
                      <p className="text-sm font-medium text-slate-800 leading-snug">{t.name}</p>
                      <div className="mt-2"><ProgressBar value={t.status === "done" ? 100 : t.progress} overdue={over} /></div>
                      <div className="flex items-center justify-between mt-2.5">
                        <div className="flex items-center gap-1.5"><Avatar emp={e} size={22} /><span className="text-xs text-slate-500 truncate max-w-[80px]">{e?.name}</span></div>
                        <span className={`text-[11px] flex items-center gap-1 ${over ? "text-rose-600" : "text-slate-400"}`}>{over && <AlertTriangle size={11} />}{fmtShort(t.dueDate)}</span>
                      </div>
                      <div className="flex items-center gap-1 mt-2 pt-2 border-t border-slate-100">
                        {t.status !== "done"
                          ? <button onClick={() => openEdit(t)} className="text-xs text-slate-500 hover:text-indigo-600 flex items-center gap-1"><Pencil size={12} />Sửa</button>
                          : <button onClick={() => { reopenTask(t.id); toast("Đã mở lại công việc."); }} className="text-xs text-slate-500 hover:text-indigo-600 flex items-center gap-1"><History size={12} />Mở lại</button>}
                        <button onClick={() => setConfirm(t)} className="text-xs text-slate-400 hover:text-rose-600 flex items-center gap-1 ml-auto"><Trash2 size={12} /></button>
                      </div>
                    </div>); })}
                  {col.length === 0 && <p className="text-center text-xs text-slate-300 py-4">Trống</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskModal open={modal} editing={editing} onClose={() => setModal(false)} />
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Xóa công việc" width="max-w-md"
        footer={<><Button variant="outline" onClick={() => setConfirm(null)}>Hủy</Button>
          <Button variant="danger" onClick={() => { deleteTask(confirm.id); toast("Đã xóa công việc."); setConfirm(null); }}><Trash2 size={16} />Xóa</Button></>}>
        <p className="text-sm text-slate-600">Bạn chắc chắn muốn xóa <b>{confirm?.code}</b> · {confirm?.name}? Hành động không thể hoàn tác.</p>
      </Modal>
    </div>
  );
}

/* =========================================================================
   SIMPLIFIED SCHEDULE BOARD  (view + quick edit in one screen)
   ========================================================================= */
const SCHEDULE_CHOICES = ["office", "remote", "off", "leave", "half_leave"];

function DayEditor({ date, onClose }) {
  const { employees, schedules, upsertSchedule, clearSchedule, toast } = useStore();
  if (!date) return null;
  const past = isPast(date);
  const set = (empId, val) => {
    const res = val === "none" ? clearSchedule(empId, date) : upsertSchedule(empId, date, val);
    if (!res.ok) toast(res.msg, "error");
  };
  return (
    <Modal open={!!date} onClose={onClose} title={`Sắp lịch ngày ${fmtDate(date)}`} width="max-w-md"
      footer={<Button onClick={onClose}>Xong</Button>}>
      {past && <div className="flex items-start gap-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3"><AlertCircle size={16} className="mt-0.5" />Ngày này đã qua nên không thể chỉnh sửa.</div>}
      <div className="space-y-3">
        {employees.map((e) => {
          const cur = statusFor(schedules, e.id, date) || "none";
          return (
            <div key={e.id} className="flex items-center gap-3">
              <Avatar emp={e} size={38} />
              <span className="flex-1 font-medium text-slate-800">{e.name}</span>
              <div className="w-44">
                <Select value={cur} disabled={past} onChange={(ev) => set(e.id, ev.target.value)}>
                  <option value="none">Chưa xếp lịch</option>
                  {SCHEDULE_CHOICES.map((t) => <option key={t} value={t}>{TYPE_META[t].label}</option>)}
                </Select>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-slate-400 mt-4">Chọn trạng thái là lưu ngay. Mỗi người chỉ có một trạng thái trong một ngày.</p>
    </Modal>
  );
}

function ScheduleBoard({ go }) {
  const { employees, schedules, tasks, upsertSchedule, toast } = useStore();
  const [view, setView] = useState("week");
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; });
  const [editDate, setEditDate] = useState(null);
  const [menuFor, setMenuFor] = useState(null);
  const [taskFor, setTaskFor] = useState(null); // employeeId for new task
  const today = todayStr();
  const isWork = (t) => WORK_TYPES.includes(t);

  const move = (dir) => setCursor((c) => view === "week" ? addDays(c, dir * 7) : new Date(c.getFullYear(), c.getMonth() + dir, 1));
  const ws = startOfWeek(cursor);
  const weekDays = Array.from({ length: 5 }, (_, i) => addDays(ws, i));
  const title = view === "week" ? `Tuần ${fmtShort(ymd(weekDays[0]))} - ${fmtShort(ymd(weekDays[4]))}` : monthLabel(cursor);

  // Today metrics
  const todays = employees.map((e) => ({ emp: e, type: statusFor(schedules, e.id, today) }));
  const workingCount = todays.filter((x) => isWork(x.type)).length;
  const offCount = employees.length - workingCount;
  const inProgress = tasks.filter((t) => t.status === "in_progress" || t.status === "review");
  const soonLimit = ymd(addDays(new Date(), 3));
  const dueSoon = tasks.filter((t) => t.status !== "done" && t.dueDate <= soonLimit);
  const overdue = tasks.filter(isOverdue);
  const workloadOf = (id) => ({
    doing: tasks.filter((t) => t.assigneeId === id && (t.status === "in_progress" || t.status === "review")).length,
    soon: tasks.filter((t) => t.assigneeId === id && t.status !== "done" && t.dueDate <= soonLimit).length,
  });
  const quickSet = (id, type) => { const r = upsertSchedule(id, today, type); if (!r.ok) toast(r.msg, "error"); };

  const summary = [
    { icon: Building2, tone: "emerald", label: "Đi làm", value: workingCount },
    { icon: Ban, tone: "slate", label: "Đang nghỉ", value: offCount },
    { icon: Activity, tone: "blue", label: "Việc đang làm", value: inProgress.length },
    { icon: CalendarClock, tone: "amber", label: "Sắp đến hạn", value: dueSoon.length },
  ];
  const tones = { emerald: "#10b981", slate: "#94a3b8", blue: "#3b82f6", amber: "#f59e0b" };

  const tips = [];
  if (workingCount <= 1) tips.push(`Hôm nay chỉ có ${workingCount} người đi làm.`);
  if (offCount >= 1) tips.push(`${offCount} thành viên đang nghỉ hôm nay.`);
  if (dueSoon.length > 0) tips.push(`Có ${dueSoon.length} công việc sắp đến hạn.`);
  if (overdue.length > 0) tips.push(`Có ${overdue.length} công việc đã quá hạn, nên xử lý sớm.`);
  if (tips.length === 0) tips.push("Mọi thứ đang ổn, không có gì cần lưu ý hôm nay.");

  const QUICK = [["office", "VP"], ["remote", "Remote"], ["off", "Nghỉ"]];

  return (
    <div className="space-y-5">
      {/* Daily summary */}
      <Card className="p-4">
        <div className="flex items-center gap-2 mb-3"><span>📊</span><h3 className="font-bold text-slate-900">Tóm tắt hôm nay</h3><span className="text-sm text-slate-400">· {fmtDate(today)}</span></div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {summary.map((s) => { const I = s.icon; const c = tones[s.tone]; return (
            <div key={s.label} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: c + "1a", color: c }}><I size={18} /></div>
              <div><p className="text-xl font-bold text-slate-900 leading-none">{s.value}</p><p className="text-xs text-slate-500 mt-1">{s.label}</p></div>
            </div>); })}
        </div>
      </Card>

      {/* Team roster with quick actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {employees.map((e) => {
          const cur = statusFor(schedules, e.id, today);
          const wl = workloadOf(e.id);
          return (
            <Card key={e.id} className="p-4">
              <div className="flex items-start gap-3">
                <Avatar emp={e} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-800 truncate">{e.name}</p>
                  <p className="text-xs text-slate-400">{cur ? TYPE_META[cur].label : "Chưa xếp lịch hôm nay"}</p>
                </div>
                <div className="relative">
                  <button onClick={() => setMenuFor(menuFor === e.id ? null : e.id)} className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100"><MoreVertical size={16} /></button>
                  {menuFor === e.id && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setMenuFor(null)} />
                      <div className="absolute right-0 top-9 z-20 w-44 bg-white border border-slate-200 rounded-lg shadow-lg py-1">
                        <button onClick={() => { setMenuFor(null); setEditDate(today); }} className="w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"><Pencil size={14} />Chỉnh sửa lịch</button>
                        <button onClick={() => { setMenuFor(null); setTaskFor(e.id); }} className="w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"><Plus size={14} />Tạo công việc</button>
                        <button onClick={() => { setMenuFor(null); go("tasks"); }} className="w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"><Eye size={14} />Xem công việc</button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Quick status change for today */}
              <div className="mt-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 mb-1.5">Trạng thái hôm nay</p>
                <div className="flex gap-1.5">
                  {QUICK.map(([k, lbl]) => { const active = cur === k; return (
                    <button key={k} onClick={() => quickSet(e.id, k)}
                      className={`flex-1 text-xs font-medium px-2 py-1.5 rounded-lg border transition-colors ${active ? "text-white" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}
                      style={active ? { background: TYPE_META[k].solid, borderColor: TYPE_META[k].solid } : {}}>{lbl}</button>); })}
                </div>
              </div>

              {/* Workload context */}
              <div className="mt-3 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs bg-blue-50 text-blue-700 border border-blue-200 rounded-full px-2 py-1"><Activity size={12} />Đang làm: {wl.doing}</span>
                <span className={`inline-flex items-center gap-1.5 text-xs rounded-full px-2 py-1 border ${wl.soon > 0 ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-slate-50 text-slate-500 border-slate-200"}`}><CalendarClock size={12} />Sắp đến hạn: {wl.soon}</span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Detailed calendar */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => move(-1)}><ChevronLeft size={16} /></Button>
            <span className="font-semibold text-slate-800 min-w-[160px] text-center">{title}</span>
            <Button variant="outline" size="icon" onClick={() => move(1)}><ChevronRight size={16} /></Button>
            <Button variant="ghost" size="sm" onClick={() => { const d = new Date(); d.setHours(0, 0, 0, 0); setCursor(d); }}>Hôm nay</Button>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden lg:flex items-center gap-3">
              {SCHEDULE_CHOICES.map((t) => <span key={t} className="flex items-center gap-1.5 text-xs text-slate-500"><span className={`w-2.5 h-2.5 rounded-full ${TYPE_META[t].dot}`} />{TYPE_META[t].label}</span>)}
            </div>
            <Segmented options={[["week", "Tuần"], ["month", "Tháng"]]} value={view} onChange={setView} />
          </div>
        </div>

        {view === "week" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-3">
            {weekDays.map((d) => {
              const ds = ymd(d); const isToday = ds === today;
              const workN = employees.filter((e) => isWork(statusFor(schedules, e.id, ds))).length;
              return (
                <button key={ds} onClick={() => setEditDate(ds)}
                  className={`text-left rounded-xl border p-3 hover:shadow-md hover:border-indigo-300 transition-all ${isToday ? "border-indigo-400 ring-1 ring-indigo-200" : "border-slate-200"}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-sm text-slate-800">{WD_FULL[d.getDay()]}</span>
                    <span className={`text-[11px] px-1.5 py-0.5 rounded-full ${isToday ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"}`}>{fmtShort(ds)}</span>
                  </div>
                  <p className="text-[11px] text-emerald-600 font-medium mb-2">{workN} đi làm</p>
                  <div className="space-y-1.5">
                    {employees.map((e) => {
                      const t = statusFor(schedules, e.id, ds);
                      return (
                        <div key={e.id} className="flex items-center gap-1.5">
                          <Avatar emp={e} size={20} />
                          <span className="text-xs text-slate-600 flex-1 truncate">{e.name.split(" ").slice(-1)[0]}</span>
                          {t ? <span className="w-2 h-2 rounded-full" style={{ background: TYPE_META[t].solid }} title={TYPE_META[t].label} /> : <span className="w-2 h-2 rounded-full border border-slate-300" title="Chưa xếp" />}
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-indigo-600 mt-2.5 flex items-center gap-1"><Pencil size={11} />Sửa</p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-2 sm:p-3">
            <div className="grid grid-cols-7 text-center text-xs font-semibold text-slate-500 border-b border-slate-200">
              {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => <div key={d} className="py-2">{d}</div>)}
            </div>
            <div className="grid grid-cols-7">
              {(() => {
                const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
                const gridStart = startOfWeek(first);
                return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)).map((d, i) => {
                  const ds = ymd(d); const inMonth = d.getMonth() === cursor.getMonth();
                  const workN = employees.filter((e) => isWork(statusFor(schedules, e.id, ds))).length;
                  const isToday = ds === today;
                  return (
                    <button key={i} onClick={() => setEditDate(ds)}
                      className={`min-h-[78px] border-b border-r border-slate-100 p-2 text-left hover:bg-indigo-50/60 ${inMonth ? "bg-white" : "bg-slate-50/50"}`}>
                      <span className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full ${isToday ? "bg-indigo-600 text-white" : inMonth ? "text-slate-700" : "text-slate-300"}`}>{d.getDate()}</span>
                      {inMonth && workN > 0 && <p className="text-[11px] text-emerald-600 mt-2 font-medium">{workN} đi làm</p>}
                    </button>
                  );
                });
              })()}
            </div>
          </div>
        )}
      </Card>

      {/* Insights */}
      <Card className="p-4 bg-amber-50/40 border-amber-200">
        <div className="flex items-center gap-2 mb-2"><span>💡</span><h3 className="font-bold text-slate-900">Gợi ý</h3></div>
        <div className="space-y-1.5">
          {tips.map((t, i) => <p key={i} className="text-sm text-slate-700 flex items-start gap-2"><Lightbulb size={15} className="text-amber-500 mt-0.5 shrink-0" />{t}</p>)}
        </div>
      </Card>

      <DayEditor date={editDate} onClose={() => setEditDate(null)} />
      <TaskModal2 open={!!taskFor} editing={null} defaultAssignee={taskFor} onClose={() => setTaskFor(null)} onDelete={() => {}} />
    </div>
  );
}

/* =========================================================================
   SIMPLIFIED TASKS  (3-column Kanban)
   ========================================================================= */
const KANBAN = [
  { key: "todo", label: "Cần Làm", statuses: ["todo"], color: "#64748b", soft: "#f1f5f9" },
  { key: "in_progress", label: "Đang Làm", statuses: ["in_progress", "review"], color: "#2563eb", soft: "#eff6ff" },
  { key: "done", label: "Hoàn Thành", statuses: ["done"], color: "#059669", soft: "#ecfdf5" },
];
const groupOf = (status) => (KANBAN.find((c) => c.statuses.includes(status)) || KANBAN[0]).key;

function TaskModal2({ open, onClose, editing, onDelete, defaultAssignee }) {
  const { employees, saveTask, setTaskStatus, toast } = useStore();
  const [form, setForm] = useState(emptyTask());
  const [col, setCol] = useState("todo");
  const [err, setErr] = useState("");
  useEffect(() => {
    if (open) {
      setForm(editing ? { ...editing } : { ...emptyTask(), assigneeId: defaultAssignee || "" });
      setCol(editing ? groupOf(editing.status) : "todo");
      setErr("");
    }
  }, [open, editing]);

  const locked = col === "done"; // không sửa nội dung khi việc đã hoàn thành (BR-007)

  const submit = () => {
    if (!editing) {
      const res = saveTask({ ...form, status: col });
      if (!res.ok) { setErr(res.msg); return; }
      toast("Đã thêm công việc mới."); onClose(); return;
    }
    if (col === "done") {
      if (editing.status !== "done") setTaskStatus(editing.id, "done");
      toast("Đã chuyển sang Hoàn Thành."); onClose(); return;
    }
    const status = col === groupOf(editing.status) ? editing.status : col;
    const res = saveTask({ ...form, status }, editing.id);
    if (!res.ok) { setErr(res.msg); return; }
    toast("Đã lưu công việc."); onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? "Công việc" : "Tạo công việc"} width="max-w-md"
      footer={
        <div className="flex items-center w-full">
          {editing && <Button variant="ghost" onClick={() => onDelete(editing)} className="text-rose-600 hover:bg-rose-50"><Trash2 size={16} />Xóa</Button>}
          <div className="ml-auto flex gap-2">
            <Button variant="outline" onClick={onClose}>Hủy</Button>
            <Button onClick={submit}><Check size={16} />Lưu</Button>
          </div>
        </div>
      }>
      <div className="space-y-4">
        {err && <div className="flex items-start gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"><AlertCircle size={16} className="mt-0.5" />{err}</div>}
        <Field label="Trạng thái">
          <Segmented options={KANBAN.map((c) => [c.key, c.label])} value={col} onChange={setCol} />
        </Field>
        {locked && <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">Việc đã hoàn thành. Chuyển sang cột khác để chỉnh sửa nội dung.</div>}
        <Field label="Tên công việc" required>
          <Input value={form.name} disabled={locked} placeholder="Ví dụ: Rà soát yêu cầu" onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Giao cho" required>
          <Select value={form.assigneeId} disabled={locked} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}>
            <option value="">Chọn người làm</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Hạn hoàn thành" required>
            <Input type="date" value={form.dueDate} disabled={locked} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </Field>
          <Field label="Mức ưu tiên">
            <Select value={form.priority} disabled={locked} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              {PRIORITY_ORDER.map((pr) => <option key={pr} value={pr}>{PRIORITY_META[pr].label}</option>)}
            </Select>
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function TaskCard({ task, onOpen }) {
  const { employees } = useStore();
  const e = employees.find((x) => x.id === task.assigneeId);
  const over = isOverdue(task);
  const last = e ? e.name.split(" ").slice(-1)[0] : "";
  return (
    <div draggable onDragStart={(ev) => ev.dataTransfer.setData("text/plain", task.id)}
      onClick={() => onOpen(task)}
      className={`bg-white rounded-xl border p-3 shadow-sm cursor-pointer hover:shadow-md hover:border-indigo-300 transition-all ${over ? "border-rose-200" : "border-slate-200"}`}>
      <p className="text-sm font-semibold text-slate-800 leading-snug mb-2.5">{task.name}</p>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 min-w-0"><Avatar emp={e} size={22} /><span className="text-xs text-slate-500 truncate">{last}</span></div>
        <span className={`text-[11px] flex items-center gap-1 ${over ? "text-rose-600 font-medium" : "text-slate-400"}`}>{over && <AlertTriangle size={11} />}{fmtShort(task.dueDate)}</span>
      </div>
    </div>
  );
}

function TasksBoard() {
  const { tasks, setTaskStatus, reopenTask, deleteTask, toast } = useStore();
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [dragCol, setDragCol] = useState(null);

  const moveToColumn = (task, colKey) => {
    const target = KANBAN.find((c) => c.key === colKey);
    if (!target || target.statuses.includes(task.status)) return;
    if (colKey === "in_progress" && task.status === "done") { reopenTask(task.id); toast("Đã mở lại công việc."); return; }
    setTaskStatus(task.id, colKey);
  };
  const onDrop = (colKey, ev) => {
    ev.preventDefault(); setDragCol(null);
    const id = ev.dataTransfer.getData("text/plain");
    const task = tasks.find((t) => t.id === id);
    if (task) moveToColumn(task, colKey);
  };
  const openTask = (t) => { setEditing(t); setModal(true); };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Bảng công việc</h2>
          <p className="text-sm text-slate-400">Kéo thẻ để đổi cột, hoặc bấm vào thẻ để sửa.</p>
        </div>
        <Button size="lg" onClick={() => { setEditing(null); setModal(true); }} className="shadow-sm"><Plus size={18} />Tạo Công Việc</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
        {KANBAN.map((col) => {
          const items = tasks.filter((t) => col.statuses.includes(t.status));
          const active = dragCol === col.key;
          return (
            <div key={col.key}
              onDragOver={(ev) => { ev.preventDefault(); setDragCol(col.key); }}
              onDragLeave={() => setDragCol((c) => (c === col.key ? null : c))}
              onDrop={(ev) => onDrop(col.key, ev)}
              className={`rounded-2xl border transition-colors ${active ? "border-indigo-400 bg-indigo-50/50" : "border-slate-200 bg-slate-50"}`}>
              <div className="flex items-center gap-2 px-4 py-3 rounded-t-2xl" style={{ background: col.soft }}>
                <span className="w-3 h-3 rounded-full" style={{ background: col.color }} />
                <h3 className="font-semibold" style={{ color: col.color }}>{col.label}</h3>
                <span className="ml-auto text-xs font-bold text-white rounded-full px-2 py-0.5 min-w-[22px] text-center" style={{ background: col.color }}>{items.length}</span>
              </div>
              <div className="px-3 py-3 space-y-2.5 min-h-[100px]">
                {items.map((t) => <TaskCard key={t.id} task={t} onOpen={openTask} />)}
                {items.length === 0 && <p className="text-center text-xs text-slate-300 py-6">Kéo thẻ vào đây</p>}
              </div>
            </div>
          );
        })}
      </div>

      <TaskModal2 open={modal} editing={editing} onClose={() => setModal(false)} onDelete={(t) => { setModal(false); setConfirm(t); }} />
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Xóa công việc" width="max-w-md"
        footer={<><Button variant="outline" onClick={() => setConfirm(null)}>Hủy</Button>
          <Button variant="danger" onClick={() => { deleteTask(confirm.id); toast("Đã xóa công việc."); setConfirm(null); }}><Trash2 size={16} />Xóa</Button></>}>
        <p className="text-sm text-slate-600">Xóa công việc <b>{confirm?.name}</b>? Hành động không thể hoàn tác.</p>
      </Modal>
    </div>
  );
}

/* =========================================================================
   HELP CENTER  (in-app user guide)
   ========================================================================= */
function HelpLegend({ kind }) {
  let pills = [];
  if (kind === "schedule") pills = SCHEDULE_CHOICES.map((t) => ({ label: TYPE_META[t].label, cls: TYPE_META[t].chip, dot: TYPE_META[t].solid }));
  if (kind === "task") pills = KANBAN.map((c) => ({ label: c.label, cls: "border", dot: c.color, style: { background: c.soft, color: c.color, borderColor: c.color + "55" } }));
  if (kind === "priority") pills = PRIORITY_ORDER.map((p) => ({ label: PRIORITY_META[p].label, cls: PRIORITY_META[p].chip, dot: PRIORITY_META[p].solid }));
  return (
    <div className="flex flex-wrap gap-2 mt-2">
      {pills.map((p) => (
        <span key={p.label} className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded-full border ${p.cls}`} style={p.style}>
          <span className="w-2 h-2 rounded-full" style={{ background: p.dot }} />{p.label}
        </span>
      ))}
    </div>
  );
}

const HELP_SECTIONS = [
  {
    id: "intro", icon: BookOpen, title: "1. Giới thiệu hệ thống",
    items: [
      { q: "Mục đích của TeamFlow", a: ["TeamFlow là ứng dụng web nhỏ gọn giúp nhóm 3 người theo dõi lịch làm việc và công việc (task) ở cùng một nơi.", "Mở ứng dụng lên là thấy ngay hôm nay ai đi làm, ai nghỉ và những việc cần làm."] },
      { q: "Đối tượng sử dụng", a: ["Nhóm gồm 3 thành viên: Phạm Quốc Việt (tài khoản Quản lý), Nguyễn Hoàng Vũ và Hà Trang.", "Quản lý cũng dùng chính các màn hình này để theo dõi cả nhóm."] },
      { q: "Lợi ích mang lại", a: ["Nhìn là hiểu: biết ngay ai đang làm, ai đang nghỉ.", "Gọn nhẹ: chỉ có ít mục menu, không rườm rà.", "Cập nhật nhanh: sửa lịch hay đổi trạng thái công việc chỉ vài cú bấm.", "Theo dõi việc dễ: bảng công việc dạng cột thấy rõ việc nào cần làm, đang làm, đã xong."] },
    ],
  },
  {
    id: "home", icon: LayoutDashboard, title: "2. Trang Chính",
    items: [
      { q: "Tổng quan nhóm", a: ["Ba thẻ trên cùng: Cả nhóm (tổng số thành viên), Đang làm hôm nay và Đang nghỉ hôm nay."] },
      { q: "Đang làm hôm nay", a: ["Liệt kê những người hôm nay đi làm, kèm trạng thái Văn phòng hoặc Remote."] },
      { q: "Đang nghỉ hôm nay", a: ["Liệt kê những người hôm nay nghỉ. Nếu một người chưa được xếp lịch, sẽ ghi “Chưa xếp”."] },
      { q: "Lịch tuần này", a: ["Hiển thị 5 ngày từ Thứ Hai đến Thứ Sáu, mỗi ngày liệt kê tên những người đi làm. Bấm “Mở lịch” để sang màn hình Lịch làm việc."] },
      { q: "Công việc hôm nay", a: ["Liệt kê các công việc chưa hoàn thành và đã tới ngày bắt đầu, kèm người phụ trách và trạng thái. Việc quá hạn (deadline đã qua) sẽ có ghi chú “quá hạn”."] },
      { q: "Việc sắp đến hạn", a: ["Liệt kê công việc theo thứ tự sắp đến hạn, kèm ngày đến hạn, người phụ trách và mức ưu tiên. Việc quá hạn được tô màu đỏ."] },
    ],
  },
  {
    id: "schedule", icon: CalendarDays, title: "3. Lịch Làm Việc",
    items: [
      { q: "Cách xem lịch", a: ["Vào menu “Lịch làm việc”.", "Chọn “Tuần” để xem 5 thẻ ngày (Thứ Hai đến Thứ Sáu) kèm trạng thái của cả 3 người, hoặc chọn “Tháng” để xem dạng lịch ô.", "Dùng mũi tên trái/phải để chuyển tuần hoặc tháng; bấm “Hôm nay” để quay về hiện tại."] },
      { q: "Cách cập nhật lịch", a: ["Bấm vào ngày bạn muốn sắp lịch.", "Cửa sổ “Sắp lịch ngày …” hiện ra, liệt kê cả 3 thành viên.", "Với mỗi người, mở ô chọn và chọn trạng thái. Chọn xong là lưu ngay, không cần bấm thêm nút nào."] },
      { q: "Cách chỉnh sửa lịch", a: ["Làm lại đúng các bước trên: bấm vào ngày rồi chọn trạng thái mới cho người cần đổi. Trạng thái mới sẽ thay cho trạng thái cũ.", "Lưu ý: không sửa được lịch của ngày đã qua, các ô chọn sẽ bị khóa."] },
      { q: "Ý nghĩa các trạng thái lịch", a: ["Có 5 trạng thái để chọn cho mỗi người trong ngày:"], legend: "schedule" },
    ],
  },
  {
    id: "tasks", icon: ListChecks, title: "4. Công Việc",
    items: [
      { q: "Tạo công việc mới", a: ["Vào menu “Công việc”, bấm nút lớn “Tạo Công Việc”.", "Nhập Tên công việc, chọn người ở ô Giao cho, chọn Hạn hoàn thành (deadline), chọn Mức ưu tiên rồi bấm Lưu."] },
      { q: "Giao công việc (task) cho người khác", a: ["Khi tạo hoặc sửa công việc, chọn người ở ô “Giao cho”. Đó chính là cách giao việc cho thành viên."] },
      { q: "Chỉnh sửa công việc", a: ["Bấm vào thẻ công việc, sửa thông tin trong cửa sổ rồi bấm Lưu."] },
      { q: "Xóa công việc", a: ["Bấm vào thẻ công việc, bấm nút “Xóa” ở góc dưới bên trái, rồi xác nhận."] },
      { q: "Cập nhật trạng thái (chuyển cột)", a: ["Cách 1: kéo thẻ việc sang cột khác rồi thả ra.", "Cách 2: bấm vào thẻ, ở mục “Trạng thái” chọn cột mong muốn rồi Lưu."] },
      { q: "Ý nghĩa 3 cột trạng thái", a: ["Cần Làm: việc chưa bắt đầu. Đang Làm: việc đang thực hiện. Hoàn Thành: việc đã xong."], legend: "task" },
      { q: "Ý nghĩa các mức ưu tiên", a: ["Mức ưu tiên giúp biết việc nào nên làm trước. Thẻ ưu tiên hiển thị ở khu vực “Việc sắp đến hạn” trên Trang chính."], legend: "priority" },
    ],
  },
  {
    id: "rules", icon: ShieldCheck, title: "5. Quy tắc sử dụng",
    items: [
      { q: "Mỗi người, mỗi ngày một trạng thái", a: ["Trong một ngày, mỗi người chỉ có một trạng thái lịch. Chọn trạng thái mới sẽ thay cho trạng thái cũ."] },
      { q: "Không sửa lịch ngày đã qua", a: ["Lịch của những ngày trước hôm nay bị khóa, không chỉnh được, để giữ dữ liệu chính xác."] },
      { q: "Phải điền đủ ô bắt buộc", a: ["Khi tạo công việc cần có Tên công việc, người ở ô Giao cho và Hạn hoàn thành."] },
      { q: "Hạn phải sau ngày bắt đầu", a: ["Ngày đến hạn của công việc phải muộn hơn ngày bắt đầu, nếu không hệ thống sẽ báo lỗi."] },
      { q: "Việc đã hoàn thành thì khóa", a: ["Khi việc ở cột Hoàn Thành, nội dung bị khóa. Muốn sửa, hãy chuyển nó về cột khác trước."] },
      { q: "Việc quá hạn được tô đỏ", a: ["Việc chưa xong mà đã qua hạn sẽ có viền đỏ; menu Công việc cũng hiện một số màu đỏ để nhắc."] },
      { q: "Số liệu tự cập nhật", a: ["Trang chính tự tính lại theo dữ liệu mới nhất, bạn không phải cộng trừ thủ công."] },
    ],
  },
  {
    id: "faq", icon: HelpCircle, title: "6. Câu hỏi thường gặp (FAQ)",
    items: [
      { q: "Tôi có cần đăng nhập không?", a: ["Không. Mở ứng dụng là dùng được; chọn tên mình ở góc trên bên phải."] },
      { q: "Hệ thống có mấy mục menu?", a: ["Bốn mục: Trang chính, Lịch làm việc, Công việc và Hướng dẫn."] },
      { q: "Làm sao biết hôm nay ai đi làm?", a: ["Vào Trang chính, xem thẻ “Đang làm hôm nay” và “Đang nghỉ hôm nay”."] },
      { q: "Sửa lịch ở đâu?", a: ["Vào Lịch làm việc, bấm vào ngày cần sửa rồi chọn trạng thái cho từng người."] },
      { q: "Vì sao tôi không sửa được lịch hôm qua?", a: ["Lịch của ngày đã qua bị khóa để giữ dữ liệu chính xác."] },
      { q: "“Ngày nghỉ” và “Nghỉ phép” khác gì nhau?", a: ["Đều là ngày không đi làm. “Ngày nghỉ” là ngày vốn không làm; “Nghỉ phép” dùng để đánh dấu nghỉ phép. Cả hai đều chọn trực tiếp trong lịch."] },
      { q: "Giao việc (task) cho người khác thế nào?", a: ["Khi tạo hoặc sửa công việc, chọn người ở ô “Giao cho”."] },
      { q: "Chuyển việc sang cột khác (đổi trạng thái) thế nào?", a: ["Kéo thẻ sang cột mong muốn, hoặc mở thẻ và đổi mục “Trạng thái” rồi Lưu."] },
      { q: "Tôi lỡ đánh dấu việc là Hoàn Thành?", a: ["Mở thẻ việc, đổi Trạng thái về Cần Làm hoặc Đang Làm, lúc đó mới sửa nội dung được."] },
      { q: "Vì sao thẻ việc có viền đỏ?", a: ["Vì việc đó đã quá hạn (deadline đã qua) mà chưa hoàn thành."] },
      { q: "Tôi xóa nhầm công việc thì sao?", a: ["Thao tác xóa không khôi phục được, nên hãy cân nhắc trước khi xác nhận."] },
      { q: "Dữ liệu có được giữ khi tải lại trang không?", a: ["Bản hiện tại lưu dữ liệu trong phiên làm việc; nếu tải lại trang, dữ liệu có thể trở về dữ liệu mẫu ban đầu."] },
    ],
  },
];

function HelpCenter() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(() => new Set(["intro:0"]));
  const query = q.trim().toLowerCase();
  const toggle = (key) => setOpen((s) => { const n = new Set(s); n.has(key) ? n.delete(key) : n.add(key); return n; });
  const matches = (it) => !query || (it.q + " " + it.a.join(" ")).toLowerCase().includes(query);

  const sections = HELP_SECTIONS.map((sec) => ({ ...sec, list: sec.items.filter(matches) })).filter((sec) => !query || sec.list.length > 0);

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Hướng Dẫn Sử Dụng TeamFlow</h2>
        <p className="text-sm text-slate-400 mt-1">Mọi điều bạn cần biết để dùng TeamFlow, ngay trong ứng dụng.</p>
      </div>

      {/* Quick start */}
      <Card className="p-5 bg-indigo-50/60 border-indigo-200">
        <div className="flex items-center gap-2 mb-4">
          <Rocket size={20} className="text-indigo-600" />
          <h3 className="font-bold text-slate-900 text-lg">Bắt đầu trong 1 phút</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            ["1", "Kiểm tra lịch làm việc", "Mở “Lịch làm việc” xem tuần này ai đi làm."],
            ["2", "Cập nhật lịch nếu có thay đổi", "Bấm vào ngày và chọn trạng thái cho từng người."],
            ["3", "Kiểm tra công việc được giao", "Mở “Công việc” xem việc của mình ở các cột."],
            ["4", "Cập nhật trạng thái công việc", "Kéo thẻ hoặc mở thẻ để đổi sang cột phù hợp."],
          ].map(([n, t, d]) => (
            <div key={n} className="flex gap-3 bg-white rounded-xl border border-indigo-100 p-3">
              <span className="w-7 h-7 shrink-0 rounded-full bg-indigo-600 text-white flex items-center justify-center text-sm font-bold">{n}</span>
              <div><p className="text-sm font-semibold text-slate-800">{t}</p><p className="text-xs text-slate-500 mt-0.5">{d}</p></div>
            </div>
          ))}
        </div>
      </Card>

      {/* Search */}
      <div className="relative">
        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm kiếm hướng dẫn..."
          className="w-full rounded-xl border border-slate-300 pl-11 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400" />
      </div>

      {/* Sections */}
      {sections.length === 0 && (
        <Card className="p-10 text-center">
          <HelpCircle size={28} className="mx-auto text-slate-300 mb-2" />
          <p className="text-slate-600 font-medium">Không tìm thấy hướng dẫn phù hợp</p>
          <p className="text-sm text-slate-400 mt-1">Thử từ khóa khác như “lịch”, “công việc”, “trạng thái” hoặc “deadline”.</p>
        </Card>
      )}

      {sections.map((sec) => { const I = sec.icon; return (
        <Card key={sec.id}>
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-200">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center"><I size={17} /></div>
            <h3 className="font-semibold text-slate-800">{sec.title}</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {sec.list.map((it, idx) => {
              const key = sec.id + ":" + idx;
              const isOpen = query ? true : open.has(key);
              return (
                <div key={key}>
                  <button onClick={() => toggle(key)} className="w-full flex items-center gap-3 px-5 py-3.5 text-left hover:bg-slate-50">
                    <span className="flex-1 text-sm font-medium text-slate-800">{it.q}</span>
                    <ChevronDown size={18} className={`text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 -mt-1">
                      {it.a.map((line, i) => <p key={i} className="text-sm text-slate-600 leading-relaxed mb-1.5">{line}</p>)}
                      {it.legend && <HelpLegend kind={it.legend} />}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      ); })}

      <p className="text-center text-xs text-slate-400 pb-2">TeamFlow · Hướng dẫn sử dụng trong ứng dụng</p>
    </div>
  );
}

/* =========================================================================
   LAYOUT
   ========================================================================= */
const NAV = [
  { key: "dashboard", label: "Trang chính", icon: LayoutDashboard },
  { key: "schedule", label: "Lịch làm việc", icon: CalendarDays },
  { key: "tasks", label: "Công việc", icon: ListChecks },
  { key: "help", label: "Hướng dẫn", icon: HelpCircle, bottom: true },
];
const TITLES = Object.fromEntries(NAV.map((n) => [n.key, n.label]));

function Sidebar({ page, setPage, open, setOpen }) {
  const { leaves, tasks, employees } = useStore();
  const pending = leaves.filter((l) => l.status === "pending").length;
  const overdue = tasks.filter(isOverdue).length;
  return (
    <>
      {open && <div className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed lg:static z-40 inset-y-0 left-0 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="h-16 flex items-center gap-2.5 px-5 border-b border-slate-200">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white"><CalendarClock size={20} /></div>
          <div><p className="font-bold text-slate-800 leading-tight">TeamFlow</p><p className="text-[11px] text-slate-400">Lịch & Công việc nhóm</p></div>
        </div>
        <nav className="flex-1 p-3 flex flex-col gap-1 overflow-y-auto">
          {NAV.map((n) => { const I = n.icon; const active = page === n.key; return (
            <button key={n.key} onClick={() => { setPage(n.key); setOpen(false); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${n.bottom ? "mt-auto border-t border-slate-200 rounded-none pt-4" : ""} ${active ? (n.bottom ? "text-indigo-700" : "bg-indigo-50 text-indigo-700") : "text-slate-600 hover:bg-slate-100"}`}>
              <I size={18} className={active ? "text-indigo-600" : "text-slate-400"} />
              <span className="flex-1 text-left">{n.label}</span>
              {n.key === "leaves" && pending > 0 && <span className="text-[11px] bg-amber-100 text-amber-700 rounded-full px-1.5 py-0.5 font-semibold">{pending}</span>}
              {n.key === "tasks" && overdue > 0 && <span className="text-[11px] bg-rose-100 text-rose-700 rounded-full px-1.5 py-0.5 font-semibold">{overdue}</span>}
            </button>); })}
        </nav>
        <div className="p-3 border-t border-slate-200 text-[11px] text-slate-400">
          Dữ liệu lưu trong phiên · {employees.length} thành viên
        </div>
      </aside>
    </>
  );
}

function Header({ page, setOpen }) {
  const { employees, currentUser, setCurrentUserId, isManager } = useStore();
  const [menu, setMenu] = useState(false);
  const ref = useRef(null);
  useEffect(() => { const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setMenu(false); }; document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h); }, []);
  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-6 sticky top-0 z-20">
      <div className="flex items-center gap-3">
        <button className="lg:hidden text-slate-500" onClick={() => setOpen(true)}><Menu size={22} /></button>
        <div>
          <h1 className="font-semibold text-slate-800 leading-tight">{TITLES[page]}</h1>
          <p className="text-[11px] text-slate-400 hidden sm:block">{fmtDate(todayStr())}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-4">
        <Badge className={isManager ? "bg-indigo-50 text-indigo-700 border-indigo-200" : "bg-slate-100 text-slate-600 border-slate-200"}>
          <ShieldCheck size={12} />{isManager ? "Quản lý" : "Thành viên"}
        </Badge>
        <div className="relative" ref={ref}>
          <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2 hover:bg-slate-100 rounded-lg pl-1 pr-2 py-1">
            <Avatar emp={currentUser} size={34} />
            <div className="hidden sm:block text-left"><p className="text-sm font-medium text-slate-800 leading-tight">{currentUser.name}</p><p className="text-[11px] text-slate-400">{currentUser.department}</p></div>
            <ChevronDown size={16} className="text-slate-400" />
          </button>
          {menu && (
            <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-lg py-2 max-h-80 overflow-y-auto">
              <p className="px-3 py-1.5 text-[11px] uppercase tracking-wide text-slate-400">Chuyển người dùng / vai trò</p>
              {employees.map((e) => (
                <button key={e.id} onClick={() => { setCurrentUserId(e.id); setMenu(false); }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-slate-50 ${e.id === currentUser.id ? "bg-indigo-50" : ""}`}>
                  <Avatar emp={e} size={28} />
                  <span className="flex-1 text-left text-slate-700 truncate">{e.name}</span>
                  {e.role === "manager" && <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200">QL</Badge>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

/* =========================================================================
   APP
   ========================================================================= */
function Shell() {
  const [page, setPage] = useState("dashboard");
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-slate-50 flex text-slate-800" style={{ fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" }}>
      <Sidebar page={page} setPage={setPage} open={open} setOpen={setOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Header page={page} setOpen={setOpen} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {page === "dashboard" && <Dashboard go={setPage} />}
          {page === "schedule" && <ScheduleBoard go={setPage} />}
          {page === "tasks" && <TasksBoard />}
          {page === "help" && <HelpCenter />}
        </main>
      </div>
      <Toasts />
    </div>
  );
}

export default function App() {
  return <StoreProvider><Shell /></StoreProvider>;
}