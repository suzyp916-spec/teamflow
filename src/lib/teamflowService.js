import { supabase } from './supabase'

export async function fetchEmployees() {
  const { data, error } = await supabase
    .from('employees')
    .select('*')
    .order('id', { ascending: true })

  if (error) throw error
  return data
}

export async function fetchSchedules() {
  const { data, error } = await supabase
    .from('schedules')
    .select('*')
    .order('work_date', { ascending: true })

  if (error) throw error
  return data
}

export async function fetchTasks() {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .order('due_date', { ascending: true })

  if (error) throw error
  return data
}

export async function fetchTeamFlowData() {
  const [employees, schedules, tasks] = await Promise.all([
    fetchEmployees(),
    fetchSchedules(),
    fetchTasks(),
  ])

  return {
    employees,
    schedules,
    tasks,
  }
}

export async function createTask(task) {
  const newTask = {
    id: task.id || `task_${Date.now()}`,
    title: task.title,
    description: task.description || '',
    assignee_id: task.assignee_id,
    status: task.status || 'todo',
    priority: task.priority || 'medium',
    start_date: task.start_date,
    due_date: task.due_date,
  }

  const { data, error } = await supabase
    .from('tasks')
    .insert(newTask)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function updateTask(taskId, updates) {
  const { data, error } = await supabase
    .from('tasks')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', taskId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteTask(taskId) {
  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)

  if (error) throw error
  return true
}

export async function updateSchedule(scheduleId, updates) {
  const { data, error } = await supabase
    .from('schedules')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', scheduleId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function upsertSchedule(schedule) {
  const newSchedule = {
    id: schedule.id || `sch_${schedule.work_date}_${schedule.employee_id}`,
    employee_id: schedule.employee_id,
    work_date: schedule.work_date,
    status: schedule.status,
    note: schedule.note || '',
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('schedules')
    .upsert(newSchedule, {
      onConflict: 'employee_id,work_date',
    })
    .select()
    .single()

  if (error) throw error
  return data
}

export function mapSupabaseDataToTeamFlow(data) {
    const colorMap = {
      indigo: "#4f46e5",
      sky: "#0ea5e9",
      emerald: "#10b981",
      blue: "#3b82f6",
      rose: "#f43f5e",
    }
  
    return {
      employees: data.employees.map((employee) => ({
        id: employee.id,
        name: employee.full_name,
        department: employee.position || "Nhóm Thực tập",
        role: employee.role || "member",
        initials: employee.initials || "",
        color: colorMap[employee.color] || employee.color || "#64748b",
      })),
  
      schedules: data.schedules.map((schedule) => ({
        id: schedule.id,
        employeeId: schedule.employee_id,
        date: schedule.work_date,
        type: schedule.status,
        notes: schedule.note || "",
      })),
  
      leaves: [],
  
      tasks: data.tasks.map((task, index) => ({
        id: task.id,
        code: task.id?.startsWith("task_00")
          ? `CV-${String(index + 1).padStart(3, "0")}`
          : task.id,
        name: task.title,
        description: task.description || "",
        assigneeId: task.assignee_id,
        priority: task.priority || "medium",
        status: task.status || "todo",
        startDate: task.start_date,
        dueDate: task.due_date,
        progress:
          task.status === "done"
            ? 100
            : task.status === "review"
              ? 85
              : task.status === "in_progress"
                ? 50
                : 0,
        createdAt: task.created_at ? task.created_at.slice(0, 10) : task.start_date,
      })),
    }
  }
  
  export async function fetchMappedTeamFlowData() {
    const data = await fetchTeamFlowData()
    return mapSupabaseDataToTeamFlow(data)
  }

  export async function deleteSchedule(scheduleId) {
    const { error } = await supabase
      .from('schedules')
      .delete()
      .eq('id', scheduleId)
  
    if (error) throw error
    return true
  }