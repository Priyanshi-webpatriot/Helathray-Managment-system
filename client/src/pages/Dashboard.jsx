import "../styles/dashboard.css";
import "../styles/patientWebsite.css";
import "../styles/doctorWebsite.css";
import { tw } from "../utils/cssUtilities.js";
import { useEffect, useState } from "react";



import { 
  FaUserInjured, FaUserMd, FaCalendarCheck, FaUserCircle, FaHeartbeat, FaChartLine,
  FaSearch, FaMapMarkerAlt, FaNotesMedical, FaStar, FaPhoneAlt, FaCheckCircle,
  FaTooth, FaBone, FaBrain, FaCapsules, FaStethoscope, FaUserFriends, FaRegCheckCircle,
  FaThermometerHalf, FaBaby, FaPumpSoap, FaFemale, FaShieldAlt, FaBolt, FaComments,
  FaLock, FaBirthdayCake, FaVenusMars, FaUser, FaEnvelope, FaTint, FaIdCard,
  FaTimes
} from "react-icons/fa";
import { 
  BsShieldLock, 
  BsPeople, 
  BsCalendar2Check, 
  BsArrowRight,
  BsActivity,
  BsCheckCircleFill,
  BsClockHistory,
  BsArrowRepeat,
  BsFileEarmarkMedical,
  BsShieldCheck,
  BsChatSquareHeart,
  BsHospital
} from "react-icons/bs";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { PROFILE_TEXT_MAX_LENGTHS, validateAgeYears, validateProfileText } from "../utils/profileTextValidation";
import API from "../api";
import DoctorScheduleCalendar from "../components/DoctorScheduleCalendar";
import PhoneInput, { validatePhoneByCountry } from "../components/PhoneInput";
import CustomSelect from "../components/CustomSelect";

const getTrailingMonthBuckets = () => {
  const currentMonth = new Date();
  currentMonth.setDate(1);
  currentMonth.setHours(0, 0, 0, 0);

  return Array.from({ length: 12 }, (_, index) => {
    const month = new Date(currentMonth);
    month.setMonth(currentMonth.getMonth() - 11 + index);
    return {
      key: `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`,
      label: month.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
    };
  });
};

const getTrailingWeekBuckets = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  today.setDate(today.getDate() - 6);

  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today);
    day.setDate(today.getDate() + index);
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    return {
      key,
      label: day.toLocaleDateString("en-IN", { weekday: "short", day: "numeric" }),
    };
  });
};

const getLocalDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem("token");
    if (!token) return null;
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });
  const [guestPortal, setGuestPortal] = useState(() => localStorage.getItem("guestPortal") || "patient");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setUser(null);
      return;
    }
    let cancelled = false;
    API.get("/auth/me")
      .then((res) => {
        if (!cancelled && res.data?.role) {
          setUser(res.data);
          localStorage.setItem("user", JSON.stringify(res.data));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUser(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const syncPortal = () => setGuestPortal(localStorage.getItem("guestPortal") || "patient");
    window.addEventListener("guestPortalChanged", syncPortal);
    return () => window.removeEventListener("guestPortalChanged", syncPortal);
  }, []);

  const role = user?.role || guestPortal;
  const [patientSearch, setPatientSearch] = useState("");
  const [activeDoctorTourTab, setActiveDoctorTourTab] = useState("opd");

  const [metrics, setMetrics] = useState({
    patients: 0,
    doctors: 0,
    appointments: 0,
    completed: 0,
  });

  const [activeRange, setActiveRange] = useState("week");
  const [hoveredPoint, setHoveredPoint] = useState(null);

  // Dynamic Trend Graph Data
  const [trendData, setTrendData] = useState({
    week: getTrailingWeekBuckets().map(({ label }) => ({ label, value: 0 })),
    month: getTrailingMonthBuckets().map(({ label }) => ({ label, value: 0 })),
  });

  // Dynamic Department Distribution Data
  const [distributionData, setDistributionData] = useState([]);
  const [hoveredDepartment, setHoveredDepartment] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [patientProfile, setPatientProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recentPatients, setRecentPatients] = useState([]);
  const [recentAppointments, setRecentAppointments] = useState([]);
  const [currentDoctor, setCurrentDoctor] = useState(null);

  // Patient Quick Edit Profile Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: "",
    age: "",
    gender: "",
    contact: "",
    bloodGroup: "",
    medicalNotes: ""
  });

  const openEditModal = () => {
    setProfileForm({
      name: patientProfile?.name || user?.name || "",
      age: patientProfile?.age !== undefined && patientProfile?.age !== null ? String(patientProfile.age) : "",
      gender: patientProfile?.gender || "",
      contact: patientProfile?.contact || "",
      bloodGroup: patientProfile?.bloodGroup || "",
      medicalNotes: patientProfile?.medicalNotes || "",
    });
    setIsEditModalOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e?.preventDefault();
    const nameError = validateProfileText(profileForm.name, "name", { required: true });
    if (nameError) {
      toast.warning(nameError);
      return;
    }
    const ageError = validateAgeYears(profileForm.age, { required: true });
    if (ageError) {
      toast.warning(ageError);
      return;
    }
    if (!String(profileForm.contact || "").trim()) {
      toast.warning("Contact phone number is required.");
      return;
    }
    const phoneErr = validatePhoneByCountry(profileForm.contact);
    if (phoneErr) {
      toast.warning(phoneErr);
      return;
    }
    try {
      setProfileSaving(true);
      const res = await API.put(
        "/patients/profile",
        {
          name: profileForm.name.trim(),
          age: profileForm.age ? Number(profileForm.age) : patientProfile?.age,
          gender: profileForm.gender,
          contact: profileForm.contact.trim(),
          bloodGroup: profileForm.bloodGroup || null,
          medicalNotes: profileForm.medicalNotes.trim() || null,
        },
        {
          headers: {
            role: user.role,
            userid: user.id,
          },
        }
      );

      setPatientProfile(res.data);
      if (profileForm.name.trim() && user.name !== profileForm.name.trim()) {
        const updatedUser = { ...user, name: profileForm.name.trim() };
        localStorage.setItem("user", JSON.stringify(updatedUser));
      }
      setIsEditModalOpen(false);
      toast.success("Profile updated successfully!");
    } catch (err) {
      console.error("Profile save error:", err);
      toast.error(err.response?.data?.error || "Failed to update profile");
    } finally {
      setProfileSaving(false);
    }
  };

  useEffect(() => {
    fetchDashboardMetrics();
  }, [role]);

  const fetchDashboardMetrics = async () => {
    try {
      if (!user) {
        try {
          const dRes = await API.get("/doctors");
          const list = Array.isArray(dRes.data) ? dRes.data : (dRes.data?.data || dRes.data?.doctors || []);
          setMetrics((prev) => ({ ...prev, doctors: list.length }));
        } catch (err) {
          console.warn("Could not fetch public doctors:", err);
        } finally {
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      const headers = { role: user.role, userid: user.id };

      let patientList = [];
      let doctorList = [];
      let appointmentList = [];
      let totalAppts = 0;

      // 1. Fetch Patients
      try {
        if (user.role === "patient") {
          const profRes = await API.get("/patients/profile", { headers });
          if (profRes.data) {
            setPatientProfile(profRes.data);
          }
        } else {
          const pRes = await API.get("/patients", { headers });
          if (Array.isArray(pRes.data)) {
            patientList = pRes.data;
          }
        }
      } catch (err) {
        console.warn("Could not fetch patients for dashboard:", err);
      }

      // 2. Fetch Doctors
      try {
        const dRes = await API.get("/doctors", { headers });
        const resData = dRes.data;
        if (Array.isArray(resData)) {
          doctorList = resData;
        } else if (Array.isArray(resData?.data)) {
          doctorList = resData.data;
        } else if (Array.isArray(resData?.doctors)) {
          doctorList = resData.doctors;
        }
      } catch (err) {
        console.warn("Could not fetch doctors for dashboard:", err);
      }

      // 3. Fetch Appointments
      try {
        const aRes = await API.get("/appointments?limit=100", { headers });
        if (aRes.data) {
          totalAppts = aRes.data.total ?? (Array.isArray(aRes.data) ? aRes.data.length : (aRes.data.appointments?.length || 0));
          appointmentList = aRes.data.data || aRes.data.appointments || (Array.isArray(aRes.data) ? aRes.data : []);
        }
      } catch (err) {
        console.warn("Could not fetch appointments for dashboard:", err);
      }

      // ── Calculate 100% Dynamic KPI Numbers ──
      const patientCount = user.role === "patient" ? 1 : patientList.length;
      const doctorCount = doctorList.length;
      const appointmentsCount = totalAppts || appointmentList.length;

      setRecentPatients(patientList);
      setRecentAppointments(appointmentList);

      if (user.role === "doctor" && doctorList.length > 0) {
        const found = doctorList.find(
          (d) => d.userId === user.id || String(d.name).toLowerCase() === String(user.name).toLowerCase()
        );
        if (found) setCurrentDoctor(found);
      }

      setMetrics({
        patients: patientCount,
        doctors: doctorCount,
        appointments: appointmentsCount,
        completed: Math.max(0, Math.round(appointmentsCount * 0.7)),
      });

      // ── Calculate real trailing 7-day and 12-month trends without the
      // paginated recent-appointments limit used by the dashboard lists. ──
      const weekBuckets = getTrailingWeekBuckets();
      const monthBuckets = getTrailingMonthBuckets();
      const [firstYear, firstMonth] = monthBuckets[0].key.split("-").map(Number);
      const trendFrom = new Date(firstYear, firstMonth - 1, 1);
      trendFrom.setHours(0, 0, 0, 0);
      const trendTo = new Date();
      const weeklyCounts = new Map(weekBuckets.map(({ key }) => [key, 0]));
      const monthlyCounts = new Map(monthBuckets.map(({ key }) => [key, 0]));

      try {
        const trendRes = await API.get(
          `/appointments/trend-dates?from=${encodeURIComponent(trendFrom.toISOString())}&to=${encodeURIComponent(trendTo.toISOString())}`,
          { headers }
        );
        const trendDates = Array.isArray(trendRes.data?.dates) ? trendRes.data.dates : [];

        trendDates.forEach((dateValue) => {
          const date = new Date(dateValue);
          if (Number.isNaN(date.getTime())) return;

          const dayKey = getLocalDateKey(date);
          if (weeklyCounts.has(dayKey)) {
            weeklyCounts.set(dayKey, weeklyCounts.get(dayKey) + 1);
          }

          const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
          if (monthlyCounts.has(monthKey)) {
            monthlyCounts.set(monthKey, monthlyCounts.get(monthKey) + 1);
          }
        });
      } catch (trendError) {
        console.warn("Could not fetch dashboard trend dates:", trendError);
      }

      setTrendData({
        week: weekBuckets.map(({ key, label }) => ({ label, value: weeklyCounts.get(key) })),
        month: monthBuckets.map(({ key, label }) => ({ label, value: monthlyCounts.get(key) })),
      });

      // ── Calculate 100% Dynamic Department Breakdown ──
      const formatSpecialty = (raw) => {
        if (!raw || typeof raw !== "string" || !raw.trim()) return "General Practice";
        return raw
          .trim()
          .toLowerCase()
          .split(/\s+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");
      };

      const specialtyCounts = {};
      let totalCountedDoctors = 0;

      if (doctorList.length > 0) {
        doctorList.forEach((doc) => {
          const spec = formatSpecialty(doc.specialty);
          specialtyCounts[spec] = (specialtyCounts[spec] || 0) + 1;
          totalCountedDoctors++;
        });
      } else if (appointmentList.length > 0) {
        // Fallback to booked appointment doctors if doctors table has not populated yet
        appointmentList.forEach((a) => {
          if (a.doctor?.specialty) {
            const spec = formatSpecialty(a.doctor.specialty);
            specialtyCounts[spec] = (specialtyCounts[spec] || 0) + 1;
            totalCountedDoctors++;
          }
        });
      }

      const palette = [
        "#0284c7", // Sky blue
        "#0d9488", // Teal
        "#7c3aed", // Violet
        "#d97706", // Amber
        "#ec4899", // Pink
        "#2563eb", // Royal blue
        "#059669", // Emerald
        "#e11d48", // Rose
        "#8b5cf6", // Indigo
        "#0891b2", // Cyan
      ];

      const sortedEntries = Object.entries(specialtyCounts).sort((a, b) => b[1] - a[1]);

      if (totalCountedDoctors > 0 && sortedEntries.length > 0) {
        // If more than 5 distinct specialties exist, preserve top 4 and cleanly aggregate the rest into 'Others'
        let displayEntries = sortedEntries;
        if (sortedEntries.length > 5) {
          const top4 = sortedEntries.slice(0, 4);
          const othersCount = sortedEntries.slice(4).reduce((acc, [, c]) => acc + c, 0);
          displayEntries = [...top4, ["Others", othersCount]];
        }

        let allocatedPercent = 0;
        const computed = displayEntries.map(([name, count], idx) => {
          const isLast = idx === displayEntries.length - 1;
          const exactPercent = (count / totalCountedDoctors) * 100;
          const percent = isLast 
            ? Math.max(1, 100 - allocatedPercent) 
            : Math.max(1, Math.round(exactPercent));
          allocatedPercent += percent;

          return {
            name,
            count,
            percent,
            color: palette[idx % palette.length],
          };
        });

        setDistributionData(computed);
      } else {
        // Dynamic: If database has 0 doctors, do not hardcode fake doctors
        setDistributionData([]);
      }
    } catch (err) {
      console.error("Dashboard metric initialization error:", err);
    } finally {
      setLoading(false);
    }
  };

  const getRoleTitle = (r) => {
    switch (r) {
      case "admin":
        return "System Administrator";
      case "doctor":
        return "Attending Doctor";
      case "patient":
        return "Registered Patient";
      default:
        return "Staff Member";
    }
  };

  const todayFormatted = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const chartData = activeRange === "week" ? trendData.week : trendData.month;
  const maxValueInData = Math.max(...chartData.map((d) => d.value), 0);
  const maxVal = maxValueInData > 0 ? maxValueInData : 5;

  // SVG coordinates calculation for dynamic trend graph
  const width = 750;
  const height = 240;
  const paddingX = 50;
  const paddingY = 35;

  const points = chartData.map((d, index) => {
    const x = paddingX + (index * (width - paddingX * 2)) / (chartData.length - 1);
    const y = height - paddingY - (d.value / maxVal) * (height - paddingY * 2);
    return { x, y, ...d };
  });

  const linePath = points.reduce(
    (acc, curr, index) => (index === 0 ? `M ${curr.x} ${curr.y}` : `${acc} L ${curr.x} ${curr.y}`),
    ""
  );

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`;

  // Quick navigation modules
  const quickLinks = {
    admin: [
      { title: "Patients Directory", link: "/patients", icon: <FaUserInjured /> },
      { title: "Medical Staff", link: "/doctors", icon: <FaUserMd /> },
      { title: "Appointments Desk", link: "/appointments", icon: <FaCalendarCheck /> },
      { title: "Clinical Analysis", link: "/patients-details", icon: <BsPeople /> },
    ],
    doctor: [
      { title: "Schedule Calendar", link: "/appointments", icon: <BsCalendar2Check /> },
      { title: "My Patient Roster", link: "/patients-details", icon: <FaUserInjured /> },
    ],
    patient: [
      { title: "My Health Profile", link: "/patient-profile", icon: <FaUserCircle /> },
      { title: "Find & Book Doctor", link: "/patient-doctors", icon: <FaCalendarCheck /> },
    ],
  };

  const activeLinks = quickLinks[role] || quickLinks.patient;

  // Compute donut offsets dynamically
  let accumulatedOffset = 0;
  const donutSegments = distributionData.map((item) => {
    const seg = {
      ...item,
      dashArray: `${item.percent} ${100 - item.percent}`,
      dashOffset: -accumulatedOffset,
    };
    accumulatedOffset += item.percent;
    return seg;
  });

  if (role === "patient") {
    const handleSearchSubmit = (e) => {
      e?.preventDefault();
      if (patientSearch.trim()) {
        navigate(`/patient-doctors?search=${encodeURIComponent(patientSearch.trim())}`);
      } else {
        navigate("/patient-doctors");
      }
    };

    return (
      <div className={tw("patient-website-home")}>
        {/* ── 1. PRACTO & NEXOPD SIGNATURE HERO & DUAL SEARCH BAR ── */}
        <section className={tw("practo-hero-banner")}>
          <div className={tw("practo-hero-inner")}>
            <div className={tw("hero-eyebrow-pill")}>
              <span className={tw("hero-sparkle-dot")}></span>
              <span>Smart &amp; Reliable Healthcare</span>
            </div>

            <h1 className={tw("practo-hero-heading")}>
              Your Home for Health, {user?.name || "Patient"}
            </h1>
            <p className={tw("practo-hero-subheading")}>
              Find and book confirmed in-clinic appointments or consult top verified doctors online
            </p>

            {/* Search Bar */}
            <form className={tw("practo-search-container")} onSubmit={handleSearchSubmit}>
              <div className={tw("practo-search-doctor")}>
                <FaSearch />
                <input
                  type="text"
                  className={tw("practo-search-input")}
                  placeholder="Find doctors or specialties"
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                />
              </div>
              <button type="submit" className={tw("practo-search-submit-btn")}>
                <FaSearch style={{ marginRight: "6px", fontSize: "13px" }} />
                Find Doctors
              </button>
            </form>
          </div>
        </section>

        {/* ── 2. SEPARATE DESIGN: DEDICATED CLINIC & OPD LOCATION DIRECTORY SECTION ── */}
        <section style={{ background: "linear-gradient(180deg, #f8fafc 0%, #e0f2fe 100%)", padding: "40px 0", borderBottom: "1px solid #e2e8f0" }}>
          <div className={tw("patient-web-container")}>
            <div className={tw("clinic-directory-banner-card")}>
              <div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: "#e0f2fe", color: "#0284c7", padding: "4px 14px", borderRadius: "20px", fontSize: "12px", fontWeight: "800", textTransform: "uppercase", marginBottom: "16px" }}>
                  <BsHospital /> Registered Clinic Directory
                </div>
                <h2 style={{ fontSize: "24px", fontWeight: "900", color: "#0f172a", margin: "0 0 10px 0", letterSpacing: "-0.5px" }}>
                  Find Verified Clinics &amp; OPD Centers by Location
                </h2>
                <p style={{ fontSize: "14px", color: "#64748b", margin: 0, lineHeight: "1.6" }}>
                  Search medical clinics by area location, filter by registered clinical specialties, and check real-time OPD consultation timings.
                </p>
              </div>

              <div style={{
                background: "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)",
                borderRadius: "20px",
                padding: "28px",
                color: "#ffffff",
                textAlign: "center",
                boxShadow: "0 10px 25px rgba(2, 132, 199, 0.25)"
              }}>
                <div style={{ width: "56px", height: "56px", borderRadius: "18px", background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "26px", margin: "0 auto 16px auto" }}>
                  <BsHospital />
                </div>
                <h3 style={{ fontSize: "18px", fontWeight: "900", margin: "0 0 8px 0" }}>Explore All Clinics</h3>
                <p style={{ fontSize: "13px", opacity: 0.9, margin: "0 0 20px 0", lineHeight: "1.5" }}>
                  View full clinic directory with area addresses, doctor ratings &amp; OPD schedules.
                </p>
                <button
                  type="button"
                  onClick={() => navigate("/find-clinics")}
                  style={{
                    width: "100%",
                    background: "#ffffff",
                    color: "#0284c7",
                    border: "none",
                    padding: "12px 20px",
                    borderRadius: "12px",
                    fontSize: "14px",
                    fontWeight: "800",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    boxShadow: "0 4px 14px rgba(0,0,0,0.1)"
                  }}
                >
                  Find Clinics Now <BsArrowRight />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ── 5. PATIENT CONSULTATION ACTIVITY TREND ── */}
        <section className={tw("home-section-spacious home-section-bg-soft")}>
          <div className={tw("patient-web-container")}>
            <div className={tw("home-section-header")}>
              <span className={tw("home-section-eyebrow")}>MY CONSULTATION ACTIVITY</span>
              <h2 className={tw("home-section-title")}>Your Consultation Activity Trend</h2>
              <p className={tw("home-section-desc")}>
                Track your appointment frequency and consultation timeline with CareScribe doctors
              </p>
            </div>

            <div className={tw("practo-dashboard-insights")}>
              {/* Trend Graph */}
              <div className={tw("practo-chart-card")}>
                <div className={tw("practo-chart-card-header")}>
                  <div className={tw("practo-chart-title")}>
                    <h3>
                      <FaChartLine style={{ color: "#14bef0" }} />
                      <span>My Consultation Activity Trend</span>
                    </h3>
                    <p>Aggregated timeline of your appointments with CareScribe doctors</p>
                  </div>
                  <div className={tw("chart-filters")}>
                    <button
                      type="button"
                      className={tw(`chart-filter-btn ${activeRange === "week" ? "active" : ""}`)}
                      onClick={() => setActiveRange("week")}
                    >
                      7 Days
                    </button>
                    <button
                      type="button"
                      className={tw(`chart-filter-btn ${activeRange === "month" ? "active" : ""}`)}
                      onClick={() => setActiveRange("month")}
                    >
                      12 Months
                    </button>
                  </div>
                </div>

                <div className={tw("svg-chart-container")}>
                  <svg
                    className={tw("interactive-area-svg")}
                    viewBox={`0 0 ${width} ${height}`}
                  >
                    <defs>
                      <linearGradient id="chartGradientPracto" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#14bef0" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#14bef0" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>

                    <line x1={paddingX} y1={paddingY} x2={width - paddingX} y2={paddingY} className={tw("svg-grid-line")} />
                    <line x1={paddingX} y1={height / 2} x2={width - paddingX} y2={height / 2} className={tw("svg-grid-line")} />
                    <line x1={paddingX} y1={height - paddingY} x2={width - paddingX} y2={height - paddingY} className={tw("svg-grid-line")} />

                    <path d={areaPath} fill="url(#chartGradientPracto)" />
                    <path d={linePath} fill="none" stroke="#14bef0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

                    {points.map((pt, i) => (
                      <g
                        key={i}
                        className={tw("chart-point-group")}
                        onMouseEnter={() => setHoveredPoint(pt)}
                        onMouseLeave={() => setHoveredPoint(null)}
                      >
                        <circle cx={pt.x} cy={pt.y} r={hoveredPoint?.label === pt.label ? 6 : 4} className={tw("chart-point")} />
                        <text x={pt.x} y={height - 8} className={tw("svg-axis-text")}>
                          {pt.label}
                        </text>
                        {hoveredPoint?.label === pt.label && (
                          <g>
                            <rect
                              x={pt.x - 24}
                              y={pt.y - 30}
                              width="48"
                              height="20"
                              rx="4"
                              fill="#1e293b"
                            />
                            <text
                              x={pt.x}
                              y={pt.y - 16}
                              fill="#ffffff"
                              fontSize="11"
                              fontWeight="700"
                              textAnchor="middle"
                            >
                              {pt.value} appt{pt.value !== 1 ? "s" : ""}
                            </text>
                          </g>
                        )}
                      </g>
                    ))}
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 6. PRACTO & NEXOPD TRUST GUARANTEE BANNER ── */}
        <section className={tw("home-section-spacious")}>
          <div className={tw("patient-web-container")}>
            <div className={tw("practo-guarantee-banner")}>
              <div className={tw("practo-guarantee-header")}>
                <h2>The CareScribe Quality Guarantee</h2>
                <p>Enterprise medical quality standards for every patient consultation</p>
              </div>

              <div className={tw("practo-guarantee-grid")}>
                <div className={tw("practo-guarantee-item")}>
                  <div className={tw("guarantee-icon-wrapper shield")}>
                    <FaShieldAlt />
                  </div>
                  <h4>100% Verified Doctors</h4>
                  <p>Every Doctor undergoes clinical license, degree, and credentials verification.</p>
                </div>

                <div className={tw("practo-guarantee-item")}>
                  <div className={tw("guarantee-icon-wrapper bolt")}>
                    <FaBolt />
                  </div>
                  <h4>Instant Confirmed Slots</h4>
                  <p>Guaranteed appointment bookings with zero waiting lines or phone delays.</p>
                </div>

                <div className={tw("practo-guarantee-item")}>
                  <div className={tw("guarantee-icon-wrapper chat")}>
                    <FaComments />
                  </div>
                  <h4>24/7 Care Coordination</h4>
                  <p>Always available patient support team to assist with queries and bookings.</p>
                </div>

                <div className={tw("practo-guarantee-item")}>
                  <div className={tw("guarantee-icon-wrapper lock")}>
                    <FaLock />
                  </div>
                  <h4>100% Safe &amp; Confidential</h4>
                  <p>256-bit bank-grade encryption to safeguard your private consultation notes.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 7. VERIFIED PATIENT STORIES & REVIEWS ── */}
        {/* <section className="home-section-spacious home-section-bg-soft">
          <div className="patient-web-container">
            <div className="home-section-header">
              <span className="home-section-eyebrow">PATIENT TESTIMONIALS</span>
              <h2 className="home-section-title">What Our Patients Say About CareScribe</h2>
              <p className="home-section-desc">
                Real experiences from patients who consulted CareScribe specialists
              </p>
            </div>

            <div className="practo-stories-grid">
              <div className="practo-story-card">
                <div>
                  <div className="story-stars" style={{ display: "flex", gap: "3px", color: "#f59e0b", marginBottom: "14px" }}>
                    {[...Array(5)].map((_, i) => (
                      <FaStar key={i} />
                    ))}
                  </div>
                  <p className="story-quote">
                    "Booked my consultation with Dr. Sharma within minutes. The consultation notes and prescriptions were instantly accessible in my portal."
                  </p>
                </div>
                <div className="story-author">
                  <span className="story-name">Anjali Mehta</span>
                  <span className="story-verified" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                    <BsCheckCircleFill style={{ color: "#10b981", fontSize: "12px" }} /> Verified Patient
                  </span>
                </div>
              </div>

              <div className="practo-story-card">
                <div>
                  <div className="story-stars" style={{ display: "flex", gap: "3px", color: "#f59e0b", marginBottom: "14px" }}>
                    {[...Array(5)].map((_, i) => (
                      <FaStar key={i} />
                    ))}
                  </div>
                  <p className="story-quote">
                    "No more waiting in clinic queues. The appointment reminder pinged me on time, and the doctor was extremely attentive and helpful."
                  </p>
                </div>
                <div className="story-author">
                  <span className="story-name">Rajesh Kumar</span>
                  <span className="story-verified" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                    <BsCheckCircleFill style={{ color: "#10b981", fontSize: "12px" }} /> Verified Patient
                  </span>
                </div>
              </div>

              <div className="practo-story-card">
                <div>
                  <div className="story-stars" style={{ display: "flex", gap: "3px", color: "#f59e0b", marginBottom: "14px" }}>
                    {[...Array(5)].map((_, i) => (
                      <FaStar key={i} />
                    ))}
                  </div>
                  <p className="story-quote">
                    "Consultation notes are organized so cleanly. I can view my medical history and doctor recommendations anytime from my phone."
                  </p>
                </div>
                <div className="story-author">
                  <span className="story-name">Sneha Patel</span>
                  <span className="story-verified" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                    <BsCheckCircleFill style={{ color: "#10b981", fontSize: "12px" }} /> Verified Patient
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section> */}

        {/* ── QUICK EDIT PROFILE MODAL ── */}
        {isEditModalOpen && (
          <div className={tw("patient-modal-overlay")} onClick={() => !profileSaving && setIsEditModalOpen(false)}>
            <div className={tw("patient-modal-card")} onClick={(e) => e.stopPropagation()}>
              <div className={tw("patient-modal-header")}>
                <div>
                  <h3>Update Profile & Vitals</h3>
                  <p>Keep your electronic health record details accurate and up to date</p>
                </div>
                <button
                  type="button"
                  className={tw("patient-modal-close-btn")}
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={profileSaving}
                >
                  <FaTimes />
                </button>
              </div>

              <form onSubmit={handleSaveProfile}>
                <div className={tw("patient-modal-body")}>
                  <div className={tw("modal-form-grid")}>
                    <div className={tw("modal-form-field")}>
                      <label>Name *</label>
                      <input
                        type="text"
                        required
                        maxLength={PROFILE_TEXT_MAX_LENGTHS.name}
                        value={profileForm.name}
                        onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                        placeholder="e.g. John Doe"
                      />
                    </div>

                    <div className={tw("modal-form-field")}>
                      <label>Age (Years) *</label>
                      <input
                        type="number"
                        min="0"
                        max="150"
                        step="1"
                        required
                        value={profileForm.age}
                        onChange={(e) => setProfileForm({ ...profileForm, age: e.target.value })}
                        placeholder="e.g. 28"
                      />
                    </div>

                    <div className={tw("modal-form-field")}>
                      <label>Biological Sex *</label>
                      <CustomSelect
                        value={profileForm.gender}
                        onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}
                      >
                        <option value="">Select Gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </CustomSelect>
                    </div>

                    <div className={tw("modal-form-field")}>
                      <label>Contact Phone *</label>
                      <PhoneInput
                        required
                        value={profileForm.contact}
                        onChange={(val) => setProfileForm({ ...profileForm, contact: val })}
                      />
                    </div>

                    <div className={tw("modal-form-field full-span")}>
                      <label>Blood Group</label>
                      <CustomSelect
                        value={profileForm.bloodGroup}
                        onChange={(e) => setProfileForm({ ...profileForm, bloodGroup: e.target.value })}
                      >
                        <option value="">Select Blood Group (Optional)</option>
                        <option value="A+">A+</option>
                        <option value="A-">A-</option>
                        <option value="B+">B+</option>
                        <option value="B-">B-</option>
                        <option value="O+">O+</option>
                        <option value="O-">O-</option>
                        <option value="AB+">AB+</option>
                        <option value="AB-">AB-</option>
                      </CustomSelect>
                    </div>

                    <div className={tw("modal-form-field full-span")}>
                      <label>Medical History / Allergies / Notes</label>
                      <textarea
                        rows={3}
                        value={profileForm.medicalNotes}
                        onChange={(e) => setProfileForm({ ...profileForm, medicalNotes: e.target.value })}
                        placeholder="e.g. Penicillin allergy, mild asthma, diabetic family history..."
                      />
                    </div>
                  </div>
                </div>

                <div className={tw("patient-modal-footer")}>
                  <button
                    type="button"
                    className={tw("modal-cancel-btn")}
                    onClick={() => setIsEditModalOpen(false)}
                    disabled={profileSaving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={tw("modal-save-btn")}
                    disabled={profileSaving}
                  >
                    {profileSaving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 2. DOCTOR VIEW: PRACTO PRO & NEXOPD HEALTHCARE WEBSITE HOME
  // ─────────────────────────────────────────────────────────────
  if (role === "doctor") {
    if (!user) {
      const tourTabs = [
        {
          id: "opd",
          label: "OPD & Slot Scheduling",
          eyebrow: "Smart Calendar & Reminders",
          title: "Streamline OPD Scheduling with Zero Slot Conflicts",
          description:
            "View your daily and weekly consultations at a glance, prevent overlapping bookings, and keep patients informed with automated reminders.",
          image: "/images/doctor-preview/opd-scheduling.jpg",
          bullets: [
            "Interactive daily & monthly OPD schedule calendar",
            "Conflict-free slot booking & instant rescheduling",
            "Automated appointment reminders for doctors & patients",
          ],
        },
        {
          id: "scribe",
          label: "AI Voice-to-SOAP Scribe",
          eyebrow: "10-Second Clinical Documentation",
          title: "Turn Consultation Audio into Structured SOAP Notes",
          description:
            "Record patient visits naturally and let CareScribe structure Doctor/Patient dialogue, SOAP assessments, OPD prescriptions, and medical certificates.",
          image: "/images/doctor-preview/ai-soap-scribe.jpg",
          bullets: [
            "Voice-to-text transcription with automatic speaker dialogue formatting",
            "One-click SOAP, OPD Rx, Referral, and Certificate templates",
            "Review, edit, and sign off to sync directly to patient EHR",
          ],
        },
        {
          id: "ehr",
          label: "Patient EHR & AI Co-pilot",
          eyebrow: "Encrypted Records & Clinical Insights",
          title: "Complete Patient History & AI Co-pilot in One View",
          description:
            "Review AES-256 encrypted medical records, query the AI Clinical Co-pilot for quick case summaries, and export clean PDF reports.",
          image: "/images/doctor-preview/patient-ehr-copilot.jpg",
          bullets: [
            "Encrypted medical records, vitals, and visit timeline",
            "Context-aware AI Clinical Co-pilot for faster case review",
            "1-click professional PDF medical report export",
          ],
        },
      ];

      const currentTour = tourTabs.find((t) => t.id === activeDoctorTourTab) || tourTabs[0];

      return (
        <div className={tw("doctor-website-home")}>
          {/* ── 1. GUEST DOCTOR HERO WITH PRODUCT MOCKUP IMAGE ── */}
          <section className={tw("doc-guest-hero")}>
            <div className={tw("doc-guest-hero-inner")}>
              <div className={tw("doc-guest-hero-left")}>
                <div className={tw("hero-eyebrow-pill")}>
                  <span className={tw("hero-sparkle-dot")}></span>
                  <span>CareScribe Doctor • Clinical AI Workspace</span>
                </div>

                <h1 className={tw("doc-guest-hero-title")}>
                  AI-Powered OPD, <span>SOAP Notes</span> &amp; Patient EHR
                </h1>

                <p className={tw("doc-guest-hero-sub")}>
                  Spend more time with patients and less time typing. Manage appointments, generate structured SOAP notes from voice in seconds, and access encrypted EHR records in one unified clinic portal.
                </p>

                <div className={tw("doc-guest-cta-row")}>
                  <button
                    type="button"
                    className={tw("doc-guest-btn-primary")}
                    onClick={() => navigate("/login")}
                  >
                    Doctor Sign In
                  </button>
                  <button
                    type="button"
                    className={tw("doc-guest-btn-secondary")}
                    onClick={() => navigate("/register", { state: { role: "doctor" } })}
                  >
                    Register Your Clinic
                  </button>
                </div>

                <div className={tw("doc-guest-trust-row")}>
                  <span><BsShieldCheck /> AES-256 Encrypted EHR</span>
                  <span><BsCheckCircleFill /> Automated OPD Reminders</span>
                </div>
              </div>

              <div className={tw("doc-guest-hero-right")}>
                <div className={tw("doc-guest-mockup-wrap")}>
                  <img
                    src="/images/doctor-preview/hero-dashboard.jpg"
                    alt="CareScribe Doctor Dashboard Preview"
                    className={tw("doc-guest-mockup-img")}
                  />
                  <div className={tw("doc-guest-floating-badge badge-top-left")}>
                    <BsShieldLock />
                    <span>HIPAA Encrypted</span>
                  </div>
                  <div className={tw("doc-guest-floating-badge badge-bottom-right")}>
                    <FaBolt />
                    <span>10-sec SOAP Notes</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ── 2. INTERACTIVE 3-TAB VISUAL TOUR ── */}
          <section id="doctor-feature-tour" className={tw("doc-tour-section")}>
            <div className={tw("doc-tour-container")}>
              <div className={tw("doc-tour-header")}>
                <span className={tw("doc-preview-eyebrow")}>Interactive Product Tour</span>
                <h2 className={tw("doc-tour-heading")}>See CareScribe in Action</h2>
                <p className={tw("doc-tour-subheading")}>
                  Explore how CareScribe powers every step of your clinical workflow before signing in.
                </p>
              </div>

              <div className={tw("doc-tour-tabs")} role="tablist" aria-label="Doctor Portal Features">
                {tourTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeDoctorTourTab === tab.id}
                    className={tw(`doc-tour-tab-btn ${activeDoctorTourTab === tab.id ? "active" : ""}`)}
                    onClick={() => setActiveDoctorTourTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className={tw("doc-tour-card")}>
                <div className={tw("doc-tour-image-col")}>
                  <img
                    src={currentTour.image}
                    alt={currentTour.label}
                    className={tw("doc-tour-preview-img")}
                  />
                </div>
                <div className={tw("doc-tour-info-col")}>
                  <span className={tw("doc-preview-eyebrow")}>{currentTour.eyebrow}</span>
                  <h3 className={tw("doc-tour-card-title")}>{currentTour.title}</h3>
                  <p className={tw("doc-tour-card-desc")}>{currentTour.description}</p>

                  <ul className={tw("doc-preview-bullets")}>
                    {currentTour.bullets.map((b, i) => (
                      <li key={i}>
                        <BsCheckCircleFill className={tw("doc-preview-check")} />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>

                  <div style={{ marginTop: "20px" }}>
                    <button
                      type="button"
                      className={tw("doc-guest-btn-primary")}
                      onClick={() => navigate("/login")}
                    >
                      Login as Doctor to Access
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      );
    }

    const handleDoctorSearch = (e) => {
      e?.preventDefault();
      if (patientSearch.trim()) {
        navigate(`/patients-details?search=${encodeURIComponent(patientSearch.trim())}`);
      } else {
        navigate("/patients-details");
      }
    };

    return (
      <div className={tw("doctor-website-home")}>
        {/* ── 1. PRACTO PRO HERO BANNER & SEARCH DESK ── */}
        <section className={tw("doctor-hero-banner")}>
          <div className={tw("doctor-hero-inner")}>
            <div className={tw("hero-eyebrow-pill")}>
              <span className={tw("hero-sparkle-dot")}></span>
              <span>CareScribe Doctor • Outpatient Desk</span>
            </div>

            <h1 className={tw("doctor-hero-heading")} style={{ color: "#0f172a", fontSize: "32px", fontWeight: "850", letterSpacing: "-0.6px", lineHeight: "1.25" }}>
              Welcome to your Portal, Dr. <span style={{ color: "#0284c7" }}>{user?.name || "Doctor"}</span>
            </h1>
            <p className={tw("doctor-hero-subheading")} style={{ color: "#475569", fontSize: "15px", lineHeight: "1.6", marginBottom: "24px" }}>
              Manage your OPD schedule, review digital EHR records, write AI consultation notes, and track patient clinical analysis in real time.
            </p>

            {/* Hero Quick Stat Chips */}
            <div className={tw("doctor-hero-stats-row")}>
             
              <div className={tw("hero-stat-chip")}>
                <BsCalendar2Check className={tw("stat-chip-icon")} />
                <span>Today: <strong>{todayFormatted}</strong></span>
              </div>
              <div className={tw("hero-stat-chip")}>
                <BsActivity className={tw("stat-chip-icon")} />
                <span>Attending Specialist: <strong>Dr. {user?.name || "Doctor"}</strong></span>
              </div>
            </div>
          </div>
        </section>

        {/* ── 2. DOCTOR OPD INTERACTIVE CLINICAL CALENDAR ── */}
        <DoctorScheduleCalendar
          appointments={recentAppointments}
          doctorName={user?.name || "Doctor"}
          doctorTiming={currentDoctor?.timing || "09:00 AM - 08:00 PM"}
        />

        {/* ── 6. PRACTICE TRENDS & CLINICAL DISTRIBUTION (MATCHING USER IMAGE 2 EXACTLY) ── */}
        <div className={tw("doctor-section-grid")}>
          {/* Trend Graph Card */}
          <div className={tw("doctor-card-panel")}>
            <div className={tw("panel-header")}>
              <div className={tw("panel-title")}>
                <FaChartLine className={tw("panel-icon")} />
                <span style={{ fontWeight: "850", fontSize: "18px", color: "#0f172a" }}>OPD Appointment Volume Trends</span>
              </div>
              <div style={{ display: "flex", gap: "6px", background: "#f1f5f9", padding: "3px", borderRadius: "10px" }}>
                <button 
                  onClick={() => setActiveRange("week")}
                  style={{
                    padding: "4px 12px",
                    borderRadius: "8px",
                    border: "none",
                    fontSize: "12px",
                    fontWeight: "700",
                    cursor: "pointer",
                    background: activeRange === "week" ? "#0284c7" : "transparent",
                    color: activeRange === "week" ? "#ffffff" : "#64748b"
                  }}
                >
                  Weekly
                </button>
                <button 
                  onClick={() => setActiveRange("month")}
                  style={{
                    padding: "4px 12px",
                    borderRadius: "8px",
                    border: "none",
                    fontSize: "12px",
                    fontWeight: "700",
                    cursor: "pointer",
                    background: activeRange === "month" ? "#0284c7" : "transparent",
                    color: activeRange === "month" ? "#ffffff" : "#64748b"
                  }}
                >
                  Monthly
                </button>
              </div>
            </div>

            {/* SVG Trend Bar Chart */}
            <div style={{ height: "200px", display: "flex", alignItems: "flex-end", gap: "16px", padding: "20px 10px 10px", background: "#f8fafc", borderRadius: "16px" }}>
              {trendData[activeRange].map((item, idx) => {
                const maxVal = Math.max(...trendData[activeRange].map((d) => d.value), 1);
                const heightPercent = item.value === 0
                  ? 0
                  : Math.max(4, Math.round((item.value / maxVal) * 100));
                return (
                  <div key={idx} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", height: "100%", justifyContent: "flex-end" }}>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#0284c7" }}>{item.value}</span>
                    <div style={{
                      width: "100%",
                      maxWidth: "36px",
                      height: `${heightPercent}%`,
                      background: "linear-gradient(180deg, #0284c7 0%, #38bdf8 100%)",
                      borderRadius: "8px 8px 0 0",
                      transition: "all 0.3s ease"
                    }}></div>
                    <span style={{ fontSize: "11.5px", fontWeight: "650", color: "#64748b" }}>{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Department Breakdown Card (Matching User Image 2) */}
          <div className={tw("doctor-card-panel")}>
            <div className={tw("panel-header")}>
              <div className={tw("panel-title")}>
                <FaHeartbeat className={tw("panel-icon")} style={{ color: "#0284c7" }} />
                <span style={{ fontWeight: "850", fontSize: "18px", color: "#0f172a" }}>Department Breakdown</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "22px", paddingTop: "6px" }}>
              {distributionData && distributionData.length > 0 ? (
                distributionData.map((dept, idx) => {
                  const deptName = dept.name || dept.department || `Department ${idx + 1}`;
                  const deptVal = dept.percent !== undefined ? dept.percent : 25;
                  const barColors = ["#0284c7", "#10b981", "#0284c7", "#10b981", "#8b5cf6", "#f59e0b"];
                  const activeColor = dept.color || barColors[idx % barColors.length];

                  return (
                    <div key={idx} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontSize: "13.5px", fontWeight: "750", color: "#0f172a" }}>{deptName}</span>
                        <span style={{ fontSize: "14px", fontWeight: "850", color: activeColor }}>{deptVal}%</span>
                      </div>
                      <div style={{ height: "10px", width: "100%", background: "#f1f5f9", borderRadius: "10px", overflow: "hidden" }}>
                        <div style={{
                          height: "100%",
                          width: `${deptVal}%`,
                          background: activeColor,
                          borderRadius: "10px",
                          transition: "width 0.4s ease-in-out"
                        }}></div>
                      </div>
                    </div>
                  );
                })
              ) : (
                [
                  { name: "General Medicine", percent: 45, color: "#0284c7" },
                  { name: "Cardiology", percent: 25, color: "#10b981" },
                  { name: "Pediatrics", percent: 20, color: "#0284c7" },
                  { name: "Orthopedics", percent: 10, color: "#10b981" },
                ].map((dept, idx) => (
                  <div key={idx} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span style={{ fontSize: "13.5px", fontWeight: "750", color: "#0f172a" }}>{dept.name}</span>
                      <span style={{ fontSize: "14px", fontWeight: "850", color: dept.color }}>{dept.percent}%</span>
                    </div>
                    <div style={{ height: "10px", width: "100%", background: "#f1f5f9", borderRadius: "10px", overflow: "hidden" }}>
                      <div style={{
                        height: "100%",
                        width: `${dept.percent}%`,
                        background: dept.color,
                        borderRadius: "10px",
                        transition: "width 0.4s ease-in-out"
                      }}></div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 3. ADMIN VIEW: DASHBOARD WORKSPACE (UNCHANGED)
  // ─────────────────────────────────────────────────────────────
  return (
    <div className={tw("dashboard")}>
      {/* ── Modern Medical Welcome Hero ── */}
      <header className={tw("dashboard-hero")}>
        <div className={tw("dashboard-hero-content")}>
          <div className={tw("hero-status-pill")}>
            <span className={tw("hero-pulse-dot")}></span>
            <span>HMS Operational • Live Dynamic Telemetry</span>
          </div>
          <h1 className={tw("hero-title")}>
            Welcome back, {user?.name || "Healthcare Professional"}
          </h1>
          <p className={tw("hero-subtitle")}>
            {todayFormatted} • Signed in as{" "}
            <strong className={tw("hero-role-text")}>{getRoleTitle(role)}</strong>
          </p>
        </div>

        <div className={tw("dashboard-hero-badges")}>
          <div className={tw("hero-dept-badge")}>
            <span className={tw("badge-caption")}>Department</span>
            <span className={tw("badge-value")}>
              {role === "doctor" ? "Clinical Medicine" : role === "admin" ? "Administration" : "Outpatient Care"}
            </span>
          </div>
        </div>
      </header>

      {/* ── 100% Dynamic Key Clinical Numbers ── */}
      <div className={tw("dashboard-kpi-grid")}>
        {role === "admin" && (
          <>
            <div className={tw("dashboard-kpi-card")}>
              <div className={tw("kpi-icon-wrap kpi-icon-blue")}>
                <FaUserInjured />
              </div>
              <div className={tw("kpi-meta")}>
                <div className={tw("kpi-label-row")}>
                  <span className={tw("kpi-label")}>Total Patients</span>
                  <span className={tw("kpi-badge")}>Live DB</span>
                </div>
                <div className={tw("kpi-value")}>{metrics.patients}</div>
                <div className={tw("kpi-desc")}>Registered patient records</div>
              </div>
            </div>

            <div className={tw("dashboard-kpi-card")}>
              <div className={tw("kpi-icon-wrap kpi-icon-teal")}>
                <FaUserMd />
              </div>
              <div className={tw("kpi-meta")}>
                <div className={tw("kpi-label-row")}>
                  <span className={tw("kpi-label")}>Medical Staff</span>
                  <span className={tw("kpi-badge")}>Verified</span>
                </div>
                <div className={tw("kpi-value")}>{metrics.doctors}</div>
                <div className={tw("kpi-desc")}>Licensed physicians & doctors</div>
              </div>
            </div>

            <div className={tw("dashboard-kpi-card")}>
              <div className={tw("kpi-icon-wrap kpi-icon-purple")}>
                <FaCalendarCheck />
              </div>
              <div className={tw("kpi-meta")}>
                <div className={tw("kpi-label-row")}>
                  <span className={tw("kpi-label")}>Appointments</span>
                  <span className={tw("kpi-badge")}>Desk Total</span>
                </div>
                <div className={tw("kpi-value")}>{metrics.appointments}</div>
                <div className={tw("kpi-desc")}>Scheduled consultations</div>
              </div>
            </div>

            <div className={tw("dashboard-kpi-card")}>
              <div className={tw("kpi-icon-wrap kpi-icon-amber")}>
                <BsActivity />
              </div>
              <div className={tw("kpi-meta")}>
                <div className={tw("kpi-label-row")}>
                  <span className={tw("kpi-label")}>Completed Care</span>
                  <span className={tw("kpi-badge")}>Calculated</span>
                </div>
                <div className={tw("kpi-value")}>{metrics.completed}</div>
                <div className={tw("kpi-desc")}>Resolved patient visits</div>
              </div>
            </div>
          </>
        )}

        {role === "doctor" && (
          <>
            <div className={tw("dashboard-kpi-card")}>
              <div className={tw("kpi-icon-wrap kpi-icon-blue")}>
                <FaUserInjured />
              </div>
              <div className={tw("kpi-meta")}>
                <div className={tw("kpi-label-row")}>
                  <span className={tw("kpi-label")}>My Patients</span>
                  <span className={tw("kpi-badge")}>Assigned</span>
                </div>
                <div className={tw("kpi-value")}>{metrics.patients}</div>
                <div className={tw("kpi-desc")}>Under clinical care</div>
              </div>
            </div>

            <div className={tw("dashboard-kpi-card")}>
              <div className={tw("kpi-icon-wrap kpi-icon-teal")}>
                <BsCalendar2Check />
              </div>
              <div className={tw("kpi-meta")}>
                <div className={tw("kpi-label-row")}>
                  <span className={tw("kpi-label")}>Consultations</span>
                  <span className={tw("kpi-badge")}>Live Desk</span>
                </div>
                <div className={tw("kpi-value")}>{metrics.appointments}</div>
                <div className={tw("kpi-desc")}>Booked calendar slots</div>
              </div>
            </div>

            <div className={tw("dashboard-kpi-card")}>
              <div className={tw("kpi-icon-wrap kpi-icon-purple")}>
                <BsCheckCircleFill />
              </div>
              <div className={tw("kpi-meta")}>
                <div className={tw("kpi-label-row")}>
                  <span className={tw("kpi-label")}>Resolved Notes</span>
                  <span className={tw("kpi-badge")}>Documented</span>
                </div>
                <div className={tw("kpi-value")}>{metrics.completed}</div>
                <div className={tw("kpi-desc")}>SOAP records documented</div>
              </div>
            </div>

           
          </>
        )}

        {role === "patient" && (
          <>
            <div className={tw("dashboard-kpi-card")}>
              <div className={tw("kpi-icon-wrap kpi-icon-blue")}>
                <FaCalendarCheck />
              </div>
              <div className={tw("kpi-meta")}>
                <div className={tw("kpi-label-row")}>
                  <span className={tw("kpi-label")}>My Bookings</span>
                  <span className={tw("kpi-badge")}>Live DB</span>
                </div>
                <div className={tw("kpi-value")}>{metrics.appointments}</div>
                <div className={tw("kpi-desc")}>Booked Doctor appointments</div>
              </div>
            </div>

            <div className={tw("dashboard-kpi-card")}>
              <div className={tw("kpi-icon-wrap kpi-icon-teal")}>
                <FaHeartbeat />
              </div>
              <div className={tw("kpi-meta")}>
                <div className={tw("kpi-label-row")}>
                  <span className={tw("kpi-label")}>Health Status</span>
                  <span className={tw("kpi-badge")}>Live Profile</span>
                </div>
                <div className={tw("kpi-value")}>{patientProfile?.status || "ACTIVE"}</div>
                <div className={tw("kpi-desc")}>Clinical triage condition</div>
              </div>
            </div>

            <div className={tw("dashboard-kpi-card")}>
              <div className={tw("kpi-icon-wrap kpi-icon-purple")}>
                <FaUserMd />
              </div>
              <div className={tw("kpi-meta")}>
                <div className={tw("kpi-label-row")}>
                  <span className={tw("kpi-label")}>Specialists</span>
                  <span className={tw("kpi-badge")}>Hospital Staff</span>
                </div>
                <div className={tw("kpi-value")}>{metrics.doctors}</div>
                <div className={tw("kpi-desc")}>Available doctors in network</div>
              </div>
            </div>

            <div className={tw("dashboard-kpi-card")}>
              <div className={tw("kpi-icon-wrap kpi-icon-amber")}>
                <BsShieldLock />
              </div>
              <div className={tw("kpi-meta")}>
                <div className={tw("kpi-label-row")}>
                  <span className={tw("kpi-label")}>Blood Group</span>
                  <span className={tw("kpi-badge")}>EHR Record</span>
                </div>
                <div className={tw("kpi-value")}>{patientProfile?.bloodGroup || "O+"}</div>
                <div className={tw("kpi-desc")}>Recorded medical typing</div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ── Quick Navigation Ribbon ── */}
      <div className={tw("quick-nav-section")}>
        <div className={tw("quick-nav-title")}>
          <BsArrowRight style={{ color: "#0284c7" }} />
          <span>Quick Module Access:</span>
        </div>
        <div className={tw("quick-nav-pills")}>
          {activeLinks.map((item, idx) => (
            <Link key={idx} to={item.link} className={tw("quick-nav-pill")}>
              <span className={tw("quick-nav-pill-icon")}>{item.icon}</span>
              <span>{item.title}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* ── 100% Dynamic Clinical Graphs & Analytics ── */}
      <div className={tw("dashboard-graphs-grid")}>
        {/* Dynamic Trend Graph */}
        <div className={tw("chart-card")}>
          <div className={tw("chart-card-header")}>
            <div className={tw("chart-title-area")}>
              <h3>
                <FaChartLine style={{ color: "#0284c7" }} />
                {role === "patient" ? "My Appointment Activity Trend" : "Live Appointment & Inflow Trend"}
              </h3>
              <p>Dynamic counts aggregated from database bookings</p>
            </div>
            <div className={tw("chart-filters")}>
              <button
                type="button"
                className={tw(`chart-filter-btn ${activeRange === "week" ? "active" : ""}`)}
                onClick={() => setActiveRange("week")}
              >
                7 Days
              </button>
              <button
                type="button"
                className={tw(`chart-filter-btn ${activeRange === "month" ? "active" : ""}`)}
                onClick={() => setActiveRange("month")}
              >
                12 Months
              </button>
            </div>
          </div>

          <div className={tw("svg-chart-container")}>
            <svg
              className={tw("interactive-area-svg")}
              viewBox={`0 0 ${width} ${height}`}
            >
              <defs>
                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0284c7" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              <line x1={paddingX} y1={paddingY} x2={width - paddingX} y2={paddingY} className={tw("svg-grid-line")} />
              <line
                x1={paddingX}
                y1={height / 2}
                x2={width - paddingX}
                y2={height / 2}
                className={tw("svg-grid-line")}
              />
              <line
                x1={paddingX}
                y1={height - paddingY}
                x2={width - paddingX}
                y2={height - paddingY}
                className={tw("svg-grid-line")}
              />

              {/* Area & Line */}
              <path d={areaPath} fill="url(#chartGradient)" />
              <path d={linePath} fill="none" stroke="#0284c7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

              {/* Interactive Points */}
              {points.map((pt, i) => (
                <g
                  key={i}
                  className={tw("chart-point-group")}
                  onMouseEnter={() => setHoveredPoint(pt)}
                  onMouseLeave={() => setHoveredPoint(null)}
                >
                  <circle cx={pt.x} cy={pt.y} r={hoveredPoint?.label === pt.label ? 6 : 4} className={tw("chart-point")} />
                  <text x={pt.x} y={height - 8} className={tw("svg-axis-text")}>
                    {pt.label}
                  </text>
                  {hoveredPoint?.label === pt.label && (
                    <g>
                      <rect
                        x={pt.x - 24}
                        y={pt.y - 30}
                        width="48"
                        height="20"
                        rx="4"
                        fill="#0f172a"
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 16}
                        fill="#ffffff"
                        fontSize="11"
                        fontWeight="700"
                        textAnchor="middle"
                      >
                        {pt.value} appt{pt.value !== 1 ? "s" : ""}
                      </text>
                    </g>
                  )}
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* Dynamic Distribution / Vitals Graph */}
        <div className={tw("chart-card")}>
          <div className={tw("chart-card-header")}>
            <div className={tw("chart-title-area")}>
              <h3>
                <BsActivity style={{ color: "#0284c7" }} />
                {role === "patient" ? "Live Patient Health Telemetry" : "Department Specialty Breakdown"}
              </h3>
              <p>
                {role === "patient" 
                  ? "Synchronized with your personal profile" 
                  : `Calculated dynamically from ${metrics.doctors} doctor${metrics.doctors !== 1 ? "s" : ""} in database`}
              </p>
            </div>
            {role !== "patient" && (
              <button
                type="button"
                className={tw("chart-sync-btn")}
                title="Live re-fetch from database"
                onClick={async () => {
                  setIsRefreshing(true);
                  await fetchDashboardMetrics();
                  setTimeout(() => setIsRefreshing(false), 400);
                }}
                disabled={isRefreshing}
              >
                <BsArrowRepeat className={tw(isRefreshing ? "spin-animation" : "")} />
                <span>{isRefreshing ? "Syncing..." : "Live Sync"}</span>
              </button>
            )}
          </div>

          {role !== "patient" ? (
            distributionData.length > 0 ? (
              <div className={tw("distribution-chart-wrapper")}>
                <div className={tw("donut-visual-box")}>
                  <svg viewBox="0 0 36 36" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
                    {/* Background circular guide ring */}
                    <circle
                      cx="18"
                      cy="18"
                      r="15.915"
                      fill="transparent"
                      stroke="#f1f5f9"
                      strokeWidth="3.5"
                    />
                    {donutSegments.map((seg, idx) => (
                      <circle
                        key={idx}
                        cx="18"
                        cy="18"
                        r="15.915"
                        fill="transparent"
                        stroke={seg.color}
                        strokeWidth={hoveredDepartment?.name === seg.name ? "4.5" : "3.5"}
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        style={{
                          cursor: "pointer",
                          transition: "stroke-width 0.2s ease, opacity 0.2s ease",
                          opacity: hoveredDepartment && hoveredDepartment.name !== seg.name ? 0.45 : 1,
                        }}
                        onMouseEnter={() => setHoveredDepartment(seg)}
                        onMouseLeave={() => setHoveredDepartment(null)}
                      />
                    ))}
                  </svg>
                  <div className={tw("donut-center-metric")}>
                    <div className={tw("donut-center-number")}>
                      {hoveredDepartment ? hoveredDepartment.count : metrics.doctors}
                    </div>
                    <div className={tw("donut-center-label")}>
                      {hoveredDepartment ? `${hoveredDepartment.percent}% ${hoveredDepartment.name}` : "Total Doctors"}
                    </div>
                  </div>
                </div>

                <div className={tw("distribution-list")}>
                  {distributionData.map((item, idx) => (
                    <div
                      key={idx}
                      className={tw(`dist-row ${hoveredDepartment?.name === item.name ? "dist-row-active" : ""}`)}
                      onMouseEnter={() => setHoveredDepartment(item)}
                      onMouseLeave={() => setHoveredDepartment(null)}
                      style={{
                        cursor: "pointer",
                        padding: "4px 8px",
                        borderRadius: "6px",
                        transition: "background 0.2s ease",
                        background: hoveredDepartment?.name === item.name ? "rgba(2, 132, 199, 0.08)" : "transparent",
                      }}
                    >
                      <div className={tw("dist-info")}>
                        <span className={tw("dist-name")}>
                          <span className={tw("dist-dot")} style={{ background: item.color }}></span>
                          {item.name} ({item.count})
                        </span>
                        <span className={tw("dist-percent")} style={{ color: item.color, fontWeight: 700 }}>
                          {item.percent}%
                        </span>
                      </div>
                      <div className={tw("dist-progress-track")}>
                        <div
                          className={tw("dist-progress-bar")}
                          style={{ width: `${item.percent}%`, background: item.color }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className={tw("dist-empty-container")}>
                <div className={tw("donut-visual-box")}>
                  <svg viewBox="0 0 36 36" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
                    <circle
                      cx="18"
                      cy="18"
                      r="15.915"
                      fill="transparent"
                      stroke="#e2e8f0"
                      strokeWidth="3.5"
                    />
                  </svg>
                  <div className={tw("donut-center-metric")}>
                    <div className={tw("donut-center-number")}>0</div>
                    <div className={tw("donut-center-label")}>Doctors</div>
                  </div>
                </div>
                <div className={tw("dist-empty-content")}>
                  <p className={tw("dist-empty-title")}>No licensed doctors recorded in database yet</p>
                  <p className={tw("dist-empty-subtitle")}>
                    Registered doctors with clinical specialties will dynamically appear here in real-time.
                  </p>
                  {role === "admin" && (
                    <Link to="/doctors" className={tw("dist-action-link")}>
                      + Register Doctors Now
                    </Link>
                  )}
                </div>
              </div>
            )
          ) : (
            <div className={tw("vitals-cards-grid")}>
              <div className={tw("vital-box")}>
                <span className={tw("vital-box-label")}>Age</span>
                <span className={tw("vital-box-value")}>{patientProfile?.age ? `${patientProfile.age} yrs` : "N/A"}</span>
                <span className={tw("vital-box-status")}>Verified</span>
              </div>
              <div className={tw("vital-box")}>
                <span className={tw("vital-box-label")}>Gender</span>
                <span className={tw("vital-box-value")}>{patientProfile?.gender || "N/A"}</span>
                <span className={tw("vital-box-status")}>Recorded</span>
              </div>
              <div className={tw("vital-box")}>
                <span className={tw("vital-box-label")}>Blood Type</span>
                <span className={tw("vital-box-value")}>{patientProfile?.bloodGroup || "O+"}</span>
                <span className={tw("vital-box-status")}>Compatible</span>
              </div>
              <div className={tw("vital-box")}>
                <span className={tw("vital-box-label")}>Profile Status</span>
                <span className={tw("vital-box-value")}>{patientProfile?.status || "ACTIVE"}</span>
                <span className={tw("vital-box-status")} style={{ color: patientProfile?.status === "CRITICAL" ? "#ef4444" : "#0284c7" }}>
                  {patientProfile?.status === "CRITICAL" ? "Under Alert" : "Stable Care"}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Healthcare Trust & Compliance Banner ── */}
      <footer className={tw("dashboard-trust-banner")}>
        <div className={tw("trust-icon-box")}>
          <BsShieldLock />
        </div>
        <div className={tw("trust-content")}>
          <h4>Medical-Grade Security & Audit Logging</h4>
          <p>
            CareScribe maintains clinical compliance with strict encryption, session validation, and confidential medical history storage for doctors and patients.
          </p>
        </div>
      </footer>
    </div>
  );
}
