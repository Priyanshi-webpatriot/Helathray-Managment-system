import { tw } from "../utils/cssUtilities.js";
import { useEffect, useState } from "react";
import API from "../api";
import ConfirmDeleteDialog from "../components/ConfirmDeleteDialog";
import { toast } from "react-toastify";
import {
  FaPlus,
  FaTrash,
  FaEdit,
  FaTimes,
  FaClock,
  FaBuilding,
  FaUserMd,
  FaUsers,
  FaCheck,
  FaBan,
  FaLayerGroup,
} from "react-icons/fa";
import { BsCalendar2Check } from "react-icons/bs";
import CustomSelect from "../components/CustomSelect.jsx";

const DAYS = [
  { value: "ALL", label: "All Days (Mon–Sun)" },
  { value: "MON", label: "Monday" },
  { value: "TUE", label: "Tuesday" },
  { value: "WED", label: "Wednesday" },
  { value: "THU", label: "Thursday" },
  { value: "FRI", label: "Friday" },
  { value: "SAT", label: "Saturday" },
  { value: "SUN", label: "Sunday" },
];

const INITIAL_SHIFT = {
  scope: "doctor",
  departmentId: "",
  doctorId: "",
  dayOfWeek: "ALL",
  shiftName: "Morning OPD",
  startTime: "09:00",
  endTime: "13:00",
  breakStart: "",
  breakEnd: "",
  slotDurationMinutes: 30,
  patientCapacity: 20,
  allowOnline: true,
};

export default function OpdManagement() {
  const [activeTab, setActiveTab] = useState("schedules");
  const [loading, setLoading] = useState(true);
  const [orgData, setOrgData] = useState(null);
  const [schedules, setSchedules] = useState([]);

  // Filters
  const [filterDept, setFilterDept] = useState("");
  const [filterDoctor, setFilterDoctor] = useState("");

  // Shift Modal
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState(null);
  const [shiftForm, setShiftForm] = useState(INITIAL_SHIFT);
  const [savingShift, setSavingShift] = useState(false);
  const [deleteConfirmShift, setDeleteConfirmShift] = useState(null);
  const [deleteConfirmDepartment, setDeleteConfirmDepartment] = useState(null);
  const [deletingShift, setDeletingShift] = useState(false);

  // Department Form
  const [deptName, setDeptName] = useState("");
  const [deptDesc, setDeptDesc] = useState("");
  const [savingDept, setSavingDept] = useState(false);

  const loadAll = async () => {
    try {
      setLoading(true);
      const [orgRes, opdRes] = await Promise.all([
        API.get("/organizations/my"),
        API.get("/opd/schedules"),
      ]);
      setOrgData(orgRes.data);
      setSchedules(Array.isArray(opdRes.data) ? opdRes.data : []);
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to load OPD management data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const membership = orgData?.membership;
  const organization = orgData?.organization;
  const departments = orgData?.departments || [];
  const members = orgData?.members || [];
  const currentDoctor = orgData?.doctor;

  const isApproved = String(membership?.status || "").toUpperCase() === "APPROVED";
  const isBlockedPendingOrRejected = Boolean(membership) && !isApproved;
  const isMultiSpecialty = String(organization?.type || "").toUpperCase() === "MULTI_SPECIALTY_CLINIC";
  const isOrgAdmin = isApproved && String(membership?.role || "").toUpperCase() === "ORG_ADMIN";
  const canManageMultiOrg = isMultiSpecialty && isOrgAdmin;
  const canManageTeamOrDepts = canManageMultiOrg;

  const approvedMembers = members.filter((m) => m.status === "APPROVED" && m.doctor);
  const approvedDoctors = approvedMembers.map((m) => m.doctor);

  const getDoctorsForDepartment = (deptId) => {
    if (!deptId) return approvedDoctors;
    const deptObj = departments.find((d) => String(d.id) === String(deptId));
    const deptNameLower = (deptObj?.name || "").trim().toLowerCase();
    return approvedMembers
      .filter(
        (m) =>
          String(m.departmentId || "") === String(deptId) ||
          (deptNameLower && (m.doctor?.specialty || "").trim().toLowerCase() === deptNameLower)
      )
      .map((m) => m.doctor);
  };

  const filterDoctorsList = getDoctorsForDepartment(filterDept);
  const modalDoctorsList = getDoctorsForDepartment(shiftForm.departmentId);

  const openCreateShift = () => {
    setEditingShiftId(null);
    setShiftForm({
      ...INITIAL_SHIFT,
      doctorId: currentDoctor?.id ? String(currentDoctor.id) : "",
    });
    setIsShiftModalOpen(true);
  };

  const openEditShift = (sch) => {
    setEditingShiftId(sch.id);
    setShiftForm({
      scope: sch.doctorId ? "doctor" : "department",
      departmentId: sch.departmentId ? String(sch.departmentId) : "",
      doctorId: sch.doctorId ? String(sch.doctorId) : "",
      dayOfWeek: sch.dayOfWeek || "ALL",
      shiftName: sch.shiftName || "Morning OPD",
      startTime: sch.startTime || "09:00",
      endTime: sch.endTime || "13:00",
      breakStart: sch.breakStart || "",
      breakEnd: sch.breakEnd || "",
      slotDurationMinutes: sch.slotDurationMinutes || 30,
      patientCapacity: sch.patientCapacity || 20,
      allowOnline: sch.allowOnline !== false,
    });
    setIsShiftModalOpen(true);
  };

  const handleSaveShift = async (e) => {
    e?.preventDefault();
    const normalizedShiftName = shiftForm.shiftName.trim();
    if (normalizedShiftName.length < 2 || normalizedShiftName.length > 60) {
      toast.warning("Shift name must be between 2 and 60 characters.");
      return;
    }
    try {
      setSavingShift(true);
      const payload = {
        ...shiftForm,
        departmentId: shiftForm.departmentId ? Number(shiftForm.departmentId) : null,
        doctorId: shiftForm.scope === "doctor" && shiftForm.doctorId ? Number(shiftForm.doctorId) : null,
        slotDurationMinutes: Number(shiftForm.slotDurationMinutes),
        patientCapacity: Number(shiftForm.patientCapacity),
      };

      if (editingShiftId) {
        await API.put(`/opd/schedules/${editingShiftId}`, payload);
        toast.success("OPD schedule updated!");
      } else {
        await API.post("/opd/schedules", payload);
        toast.success("OPD schedule created!");
      }
      setIsShiftModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to save OPD schedule.");
    } finally {
      setSavingShift(false);
    }
  };

  const handleToggleActive = async (sch) => {
    try {
      await API.put(`/opd/schedules/${sch.id}`, { isActive: !sch.isActive });
      toast.success(`Shift ${sch.isActive ? "paused" : "activated"}.`);
      await loadAll();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to update shift status.");
    }
  };

  const handleDeleteShift = async () => {
    if (!deleteConfirmShift) return;
    try {
      setDeletingShift(true);
      await API.delete(`/opd/schedules/${deleteConfirmShift.id}`);
      toast.success("OPD shift deleted.");
      setDeleteConfirmShift(null);
      await loadAll();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to delete shift.");
    } finally {
      setDeletingShift(false);
    }
  };

  const handleCreateDepartment = async (e) => {
    e?.preventDefault();
    if (deptName.trim().length < 2 || deptName.trim().length > 80) {
      toast.warning("Department name must be between 2 and 80 characters.");
      return;
    }
    try {
      setSavingDept(true);
      await API.post("/organizations/departments", { name: deptName.trim(), description: deptDesc.trim() || null });
      setDeptName("");
      setDeptDesc("");
      toast.success("Department created!");
      await loadAll();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to create department.");
    } finally {
      setSavingDept(false);
    }
  };

  const handleDeleteDepartment = async () => {
    if (!deleteConfirmDepartment) return;
    try {
      await API.delete(`/organizations/departments/${deleteConfirmDepartment.id}`);
      toast.success("Department removed.");
      setDeleteConfirmDepartment(null);
      await loadAll();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to delete department.");
    }
  };

  const handleMemberUpdate = async (memberId, payload) => {
    try {
      await API.patch(`/organizations/members/${memberId}`, payload);
      toast.success("Member updated.");
      await loadAll();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to update member.");
    }
  };

  const filteredSchedules = schedules.filter((s) => {
    if (filterDept) {
      const deptDocIds = new Set(filterDoctorsList.map((d) => d.id));
      const matchesDeptDirect = String(s.departmentId || "") === String(filterDept);
      const matchesDoctorInDept = s.doctorId && deptDocIds.has(s.doctorId);
      if (!matchesDeptDirect && !matchesDoctorInDept) return false;
    }
    if (filterDoctor && String(s.doctorId || "") !== String(filterDoctor)) return false;
    return true;
  });

  if (loading) {
    return (
      <div className={tw("doctor-web-main")} style={{ textAlign: "center", padding: "60px 20px" }}>
        <p style={{ color: "#64748b", fontWeight: 600 }}>Loading OPD Management workspace...</p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* ── HERO HEADER BANNER ── */}
      <section className={tw("doctor-hero-banner")} style={{ marginBottom: 0 }}>
        <div className={tw("doctor-hero-inner")} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "18px" }}>
          <div>
            <div className={tw("hero-eyebrow-pill")}>
              <span className={tw("hero-sparkle-dot")} />
              <span>
                {organization
                  ? `${organization.name} • ${organization.type.replace(/_/g, " ")}`
                  : "Independent OPD Practice"}
              </span>
            </div>
            <h1 className={tw("doctor-hero-heading")} style={{ marginBottom: "8px" }}>
              OPD &amp; Shift Management
            </h1>
            <p className={tw("doctor-hero-subheading")} style={{ marginBottom: 0 }}>
              Configure independent OPD shifts, break windows, patient capacity, and online appointment availability.
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            {membership && (
              <span
                style={{
                  padding: "7px 14px",
                  borderRadius: "999px",
                  fontSize: "12px",
                  fontWeight: 800,
                  background: membership.status === "APPROVED" ? "#ecfdf5" : "#fef3c7",
                  color: membership.status === "APPROVED" ? "#047857" : "#b45309",
                  border: `1px solid ${membership.status === "APPROVED" ? "#a7f3d0" : "#fde68a"}`,
                }}
              >
                {membership.role.replace(/_/g, " ")} • {membership.status}
              </span>
            )}
            {!isBlockedPendingOrRejected && (
              <button type="button" className={tw("btn-primary")} onClick={openCreateShift}>
                <FaPlus /> Add OPD Shift
              </button>
            )}
          </div>
        </div>
      </section>

      {isBlockedPendingOrRejected && (
        <div
          style={{
            background: membership?.status === "REJECTED" ? "#fef2f2" : "#fffbeb",
            border: `1px solid ${membership?.status === "REJECTED" ? "#fecaca" : "#fde68a"}`,
            borderRadius: "14px",
            padding: "14px 18px",
            color: membership?.status === "REJECTED" ? "#b91c1c" : "#92400e",
            fontSize: "13.5px",
            fontWeight: 600,
          }}
        >
          {membership?.status === "REJECTED"
            ? `Your request to join ${organization?.name} was rejected by the Organization Admin. OPD scheduling and appointments are disabled.`
            : `Your request to join ${organization?.name} is pending Organization Admin approval. OPD scheduling and appointment bookings will unlock once approved.`}
        </div>
      )}

      {/* ── TABS ── */}
      <div className={tw("doc-tour-tabs")} style={{ justifyContent: "flex-start", marginBottom: 0 }}>
        <button
          type="button"
          className={tw(`doc-tour-tab-btn ${activeTab === "schedules" ? "active" : ""}`)}
          onClick={() => setActiveTab("schedules")}
        >
          <BsCalendar2Check style={{ marginRight: 6 }} />
          OPD Schedules &amp; Shifts ({schedules.length})
        </button>
        {organization && canManageMultiOrg && (
          <>
            <button
              type="button"
              className={tw(`doc-tour-tab-btn ${activeTab === "departments" ? "active" : ""}`)}
              onClick={() => setActiveTab("departments")}
            >
              <FaLayerGroup style={{ marginRight: 6 }} />
              Departments ({departments.length})
            </button>
            <button
              type="button"
              className={tw(`doc-tour-tab-btn ${activeTab === "team" ? "active" : ""}`)}
              onClick={() => setActiveTab("team")}
            >
              <FaUsers style={{ marginRight: 6 }} />
              Team &amp; Requests ({members.length})
            </button>
          </>
        )}
      </div>

      {/* ── TAB 1: OPD SCHEDULES ── */}
      {activeTab === "schedules" && (
        <div className={tw("doctor-card-panel")} style={{ padding: "24px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "18px" }}>
            <h2 style={{ fontSize: "18px", fontWeight: 800, margin: 0 }}>Configured OPD Shifts</h2>
            {canManageMultiOrg && (
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {departments.length > 0 && (
                  <CustomSelect
                    value={filterDept}
                    onChange={(e) => {
                      const nextDept = e.target.value;
                      setFilterDept(nextDept);
                      if (filterDoctor) {
                        const nextDocs = getDoctorsForDepartment(nextDept);
                        if (!nextDocs.some((d) => String(d.id) === String(filterDoctor))) {
                          setFilterDoctor("");
                        }
                      }
                    }}
                    style={{ minWidth: "180px" }}
                  >
                    <option value="">All Departments</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </CustomSelect>
                )}
                {approvedDoctors.length > 0 && (
                  <CustomSelect value={filterDoctor} onChange={(e) => setFilterDoctor(e.target.value)} style={{ minWidth: "180px" }}>
                    <option value="">All Doctors</option>
                    {filterDoctorsList.map((doc) => (
                      <option key={doc.id} value={doc.id}>Dr. {doc.name}</option>
                    ))}
                  </CustomSelect>
                )}
              </div>
            )}
          </div>

          {filteredSchedules.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 16px", color: "#64748b" }}>
              <FaClock style={{ fontSize: "28px", color: "#0284c7", marginBottom: "10px" }} />
              <p style={{ fontWeight: 700, color: "#0f172a", marginBottom: "6px" }}>No OPD shifts configured yet</p>
              <p style={{ fontSize: "13.5px", marginBottom: "16px" }}>
                {isBlockedPendingOrRejected
                  ? "OPD shift creation is locked until the Organization Admin approves your join request."
                  : "Add independent shifts for doctors or departments with breaks, capacity, and online/walk-in modes."}
              </p>
              {!isBlockedPendingOrRejected && (
                <button type="button" className={tw("btn-primary")} onClick={openCreateShift}>
                  <FaPlus /> Create First OPD Shift
                </button>
              )}
            </div>
          ) : (
            <div className={tw("table-wrapper")}>
              <table>
                <thead>
                  <tr>
                    <th>Shift &amp; Day</th>
                    <th>Scope / Assigned</th>
                    <th>Timing &amp; Break</th>
                    <th>Capacity &amp; Slot</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSchedules.map((sch) => (
                    <tr key={sch.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: "#0f172a" }}>{sch.shiftName}</div>
                        <div style={{ fontSize: "12px", color: "#64748b" }}>{sch.dayOfWeek}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: "#0f172a" }}>
                          {sch.doctor ? `Dr. ${sch.doctor.name}` : "Department-Wide"}
                        </div>
                        <div style={{ fontSize: "12px", color: "#0284c7" }}>
                          {sch.department?.name || "General"}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{sch.startTime} – {sch.endTime}</div>
                        <div style={{ fontSize: "12px", color: "#64748b" }}>
                          {sch.breakStart && sch.breakEnd ? `Break: ${sch.breakStart}–${sch.breakEnd}` : "No break"}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }}>{sch.patientCapacity} patients</div>
                        <div style={{ fontSize: "12px", color: "#64748b" }}>{sch.slotDurationMinutes} min slots</div>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(sch)}
                          style={{
                            padding: "4px 10px",
                            borderRadius: "999px",
                            fontSize: "11.5px",
                            fontWeight: 700,
                            cursor: "pointer",
                            border: "1px solid",
                            background: sch.isActive ? "#ecfdf5" : "#f1f5f9",
                            color: sch.isActive ? "#047857" : "#64748b",
                            borderColor: sch.isActive ? "#a7f3d0" : "#cbd5e1",
                          }}
                        >
                          {sch.isActive ? "Active" : "Paused"}
                        </button>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button type="button" className={tw("btn-ghost")} style={{ padding: "6px 10px" }} onClick={() => openEditShift(sch)} title="Edit shift">
                            <FaEdit />
                          </button>
                          <button type="button" className={tw("btn-danger")} style={{ padding: "6px 10px" }} onClick={() => setDeleteConfirmShift(sch)} title="Delete shift">
                            <FaTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: DEPARTMENTS ── */}
      {activeTab === "departments" && (
        <div className={tw("doctor-section-grid")} style={{ alignItems: "start" }}>
          <div className={tw("doctor-card-panel")} style={{ padding: "24px" }}>
            <h2 style={{ fontSize: "18px", fontWeight: 800, marginBottom: "14px" }}>Organization Departments</h2>
            {departments.length === 0 ? (
              <p style={{ color: "#64748b", fontSize: "13.5px" }}>No departments created yet.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {departments.map((dept) => (
                  <div
                    key={dept.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "12px 16px",
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: "12px",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, color: "#0f172a" }}>{dept.name}</div>
                      {dept.description && <div style={{ fontSize: "12.5px", color: "#64748b" }}>{dept.description}</div>}
                    </div>
                    {canManageTeamOrDepts && (
                      <button type="button" className={tw("btn-danger")} style={{ padding: "6px 10px" }} onClick={() => setDeleteConfirmDepartment(dept)}>
                        <FaTrash />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {canManageTeamOrDepts && (
            <div className={tw("doctor-card-panel")} style={{ padding: "24px" }}>
              <h2 style={{ fontSize: "18px", fontWeight: 800, marginBottom: "14px" }}>Add New Department</h2>
              <form onSubmit={handleCreateDepartment} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "6px" }}>Department Name *</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={deptName}
                    onChange={(e) => setDeptName(e.target.value.slice(0, 80))}
                    placeholder="e.g. Cardiology, Pediatrics, Orthopedics"
                    style={{ width: "100%", padding: "10px 14px" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "6px" }}>Description (Optional)</label>
                  <textarea
                    rows={3}
                    maxLength={300}
                    value={deptDesc}
                    onChange={(e) => setDeptDesc(e.target.value.slice(0, 300))}
                    placeholder="OPD wing, floor, or specialty focus..."
                    style={{ width: "100%", padding: "10px 14px" }}
                  />
                </div>
                <button type="submit" className={tw("btn-primary")} disabled={savingDept}>
                  <FaPlus /> {savingDept ? "Adding..." : "Create Department"}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: TEAM, REQUESTS & INVITES ── */}
      {activeTab === "team" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div className={tw("doctor-card-panel")} style={{ padding: "24px" }}>
            <h2 style={{ fontSize: "18px", fontWeight: 800, marginBottom: "16px" }}>Doctors &amp; Join Requests</h2>
            <div className={tw("table-wrapper")}>
              <table>
                <thead>
                  <tr>
                    <th>Doctor</th>
                    <th>Specialty</th>
                    <th>Department</th>
                    <th>Role</th>
                    <th>Status</th>
                    {canManageTeamOrDepts && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td style={{ fontWeight: 700 }}>Dr. {m.doctor?.name || "Doctor"}</td>
                      <td>{m.doctor?.specialty || "N/A"}</td>
                      <td>
                        {canManageTeamOrDepts ? (
                          <CustomSelect
                            value={m.departmentId || ""}
                            onChange={(e) => handleMemberUpdate(m.id, { departmentId: e.target.value || null })}
                            style={{ minWidth: "150px" }}
                          >
                            <option value="">Unassigned</option>
                            {departments.map((d) => (
                              <option key={d.id} value={d.id}>{d.name}</option>
                            ))}
                          </CustomSelect>
                        ) : (
                          m.department?.name || "Unassigned"
                        )}
                      </td>
                      <td>
                        {canManageTeamOrDepts ? (
                          <CustomSelect
                            value={m.role}
                            onChange={(e) => handleMemberUpdate(m.id, { role: e.target.value })}
                            style={{ minWidth: "150px" }}
                          >
                            <option value="DOCTOR">Doctor</option>
                            <option value="ORG_ADMIN">Organization Admin</option>
                          </CustomSelect>
                        ) : (
                          m.role.replace(/_/g, " ")
                        )}
                      </td>
                      <td>
                        <span
                          style={{
                            padding: "4px 10px",
                            borderRadius: "999px",
                            fontSize: "11.5px",
                            fontWeight: 700,
                            background: m.status === "APPROVED" ? "#ecfdf5" : m.status === "PENDING" ? "#fef3c7" : "#fee2e2",
                            color: m.status === "APPROVED" ? "#047857" : m.status === "PENDING" ? "#b45309" : "#b91c1c",
                          }}
                        >
                          {m.status}
                        </span>
                      </td>
                      {canManageTeamOrDepts && (
                        <td>
                          {m.status === "PENDING" ? (
                            <div style={{ display: "flex", gap: "8px" }}>
                              <button type="button" className={tw("btn-primary")} style={{ padding: "6px 12px", fontSize: "12px" }} onClick={() => handleMemberUpdate(m.id, { status: "APPROVED" })}>
                                <FaCheck /> Approve
                              </button>
                              <button type="button" className={tw("btn-danger")} style={{ padding: "6px 12px", fontSize: "12px" }} onClick={() => handleMemberUpdate(m.id, { status: "REJECTED" })}>
                                <FaBan /> Reject
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: "12px", color: "#64748b" }}>Active</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── ADD / EDIT OPD SHIFT MODAL (UNIFIED DESIGN) ── */}
      {isShiftModalOpen && (
        <div className={tw("patient-modal-overlay")} onClick={() => !savingShift && setIsShiftModalOpen(false)}>
          <div className={tw("patient-modal-card")} onClick={(e) => e.stopPropagation()}>
            <div className={tw("patient-modal-header")}>
              <div>
                <h3>{editingShiftId ? "Edit OPD Shift" : "Create OPD Shift"}</h3>
                <p>Configure independent shift timings, breaks, capacity, and booking modes</p>
              </div>
              <button
                type="button"
                className={tw("patient-modal-close-btn")}
                onClick={() => setIsShiftModalOpen(false)}
                disabled={savingShift}
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSaveShift}>
              <div className={tw("patient-modal-body")}>
                <div className={tw("modal-form-grid")}>
                  {canManageMultiOrg && (
                    <div className={tw("modal-form-field")}>
                      <label>Schedule Scope</label>
                      <CustomSelect
                        value={shiftForm.scope}
                        onChange={(e) => setShiftForm({ ...shiftForm, scope: e.target.value })}
                      >
                        <option value="doctor">Doctor-Wise Schedule</option>
                        <option value="department">Department-Wise Schedule</option>
                      </CustomSelect>
                    </div>
                  )}

                  {departments.length > 0 && canManageMultiOrg && (
                    <div className={tw("modal-form-field")}>
                      <label>Department {shiftForm.scope === "department" ? "*" : "(Optional)"}</label>
                      <CustomSelect
                        required={shiftForm.scope === "department"}
                        value={shiftForm.departmentId}
                        onChange={(e) => {
                          const nextDept = e.target.value;
                          const nextDocs = getDoctorsForDepartment(nextDept);
                          const stillValid = nextDocs.some((d) => String(d.id) === String(shiftForm.doctorId));
                          setShiftForm({
                            ...shiftForm,
                            departmentId: nextDept,
                            doctorId: stillValid ? shiftForm.doctorId : (nextDocs[0]?.id ? String(nextDocs[0].id) : ""),
                          });
                        }}
                      >
                        <option value="">General / None</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </CustomSelect>
                    </div>
                  )}

                  {shiftForm.scope === "doctor" && canManageMultiOrg && approvedDoctors.length > 0 && (
                    <div className={tw("modal-form-field")}>
                      <label>Doctor *</label>
                      <CustomSelect
                        required
                        value={shiftForm.doctorId}
                        onChange={(e) => setShiftForm({ ...shiftForm, doctorId: e.target.value })}
                      >
                        {modalDoctorsList.length === 0 ? (
                          <option value="">No doctors in selected department</option>
                        ) : (
                          modalDoctorsList.map((doc) => (
                            <option key={doc.id} value={doc.id}>Dr. {doc.name} ({doc.specialty || "N/A"})</option>
                          ))
                        )}
                      </CustomSelect>
                    </div>
                  )}

                  <div className={tw("modal-form-field")}>
                    <label>Shift Name *</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      value={shiftForm.shiftName}
                      onChange={(e) => setShiftForm({ ...shiftForm, shiftName: e.target.value.slice(0, 60) })}
                      placeholder="e.g. Morning OPD, Evening OPD"
                    />
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>Day of Week *</label>
                    <CustomSelect
                      value={shiftForm.dayOfWeek}
                      onChange={(e) => setShiftForm({ ...shiftForm, dayOfWeek: e.target.value })}
                    >
                      {DAYS.map((d) => (
                        <option key={d.value} value={d.value}>{d.label}</option>
                      ))}
                    </CustomSelect>
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>Start Time *</label>
                    <input
                      type="time"
                      required
                      value={shiftForm.startTime}
                      onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })}
                    />
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>End Time *</label>
                    <input
                      type="time"
                      required
                      value={shiftForm.endTime}
                      onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })}
                    />
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>Break Start (Optional)</label>
                    <input
                      type="time"
                      value={shiftForm.breakStart}
                      onChange={(e) => setShiftForm({ ...shiftForm, breakStart: e.target.value })}
                    />
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>Break End (Optional)</label>
                    <input
                      type="time"
                      value={shiftForm.breakEnd}
                      onChange={(e) => setShiftForm({ ...shiftForm, breakEnd: e.target.value })}
                    />
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>Slot Duration (Minutes) *</label>
                    <CustomSelect
                      value={shiftForm.slotDurationMinutes}
                      onChange={(e) => setShiftForm({ ...shiftForm, slotDurationMinutes: Number(e.target.value) })}
                    >
                      <option value={10}>10 Minutes</option>
                      <option value={15}>15 Minutes</option>
                      <option value={20}>20 Minutes</option>
                      <option value={30}>30 Minutes</option>
                      <option value={45}>45 Minutes</option>
                      <option value={60}>60 Minutes</option>
                    </CustomSelect>
                  </div>

                  <div className={tw("modal-form-field")}>
                    <label>Patient Capacity *</label>
                    <input
                      type="number"
                      min="1"
                      max="500"
                      required
                      value={shiftForm.patientCapacity}
                      onChange={(e) => setShiftForm({ ...shiftForm, patientCapacity: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className={tw("patient-modal-footer")}>
                <button
                  type="button"
                  className={tw("modal-cancel-btn")}
                  onClick={() => setIsShiftModalOpen(false)}
                  disabled={savingShift}
                >
                  Cancel
                </button>
                <button type="submit" className={tw("modal-save-btn")} disabled={savingShift}>
                  {savingShift ? "Saving..." : editingShiftId ? "Update Shift" : "Save Shift"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── DELETE SHIFT CONFIRMATION MODAL ── */}
      {deleteConfirmShift && (
        <div
          className={tw("patient-modal-overlay")}
          onClick={() => !deletingShift && setDeleteConfirmShift(null)}
        >
          <div className={tw("patient-modal-card")} style={{ maxWidth: "460px" }} onClick={(e) => e.stopPropagation()}>
            <div className={tw("patient-modal-header")}>
              <div>
                <h3>Delete OPD Shift?</h3>
                <p>Please confirm before permanently removing this schedule</p>
              </div>
              <button
                type="button"
                className={tw("patient-modal-close-btn")}
                onClick={() => setDeleteConfirmShift(null)}
                disabled={deletingShift}
                aria-label="Close modal"
              >
                <FaTimes />
              </button>
            </div>

            <div className={tw("patient-modal-body")}>
              <p style={{ margin: "0 0 12px", fontSize: "14px", color: "#334155", lineHeight: 1.55 }}>
                Are you sure you want to delete{" "}
                <strong style={{ color: "#0f172a" }}>{deleteConfirmShift.shiftName}</strong>{" "}
                ({deleteConfirmShift.dayOfWeek})?
              </p>
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                  padding: "12px 14px",
                  fontSize: "13px",
                  color: "#475569",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <div>
                  <strong>Assigned:</strong>{" "}
                  {deleteConfirmShift.doctor ? `Dr. ${deleteConfirmShift.doctor.name}` : deleteConfirmShift.department?.name || "Clinic-Wide"}
                </div>
                <div>
                  <strong>Timing:</strong> {deleteConfirmShift.startTime} – {deleteConfirmShift.endTime}
                </div>
              </div>
            </div>

            <div className={tw("patient-modal-footer")}>
              <button
                type="button"
                className={tw("modal-cancel-btn")}
                onClick={() => setDeleteConfirmShift(null)}
                disabled={deletingShift}
              >
                Cancel
              </button>
              <button
                type="button"
                className={tw("btn-danger")}
                style={{ padding: "10px 20px", display: "inline-flex", alignItems: "center", gap: "8px", cursor: "pointer" }}
                onClick={handleDeleteShift}
                disabled={deletingShift}
              >
                <FaTrash />
                <span>{deletingShift ? "Deleting..." : "Delete Shift"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDeleteDialog
        open={!!deleteConfirmDepartment}
        title="Delete Department?"
        message="Please confirm before permanently removing this department."
        itemName={deleteConfirmDepartment?.name}
        onCancel={() => setDeleteConfirmDepartment(null)}
        onConfirm={handleDeleteDepartment}
      />
    </div>
  );
}

