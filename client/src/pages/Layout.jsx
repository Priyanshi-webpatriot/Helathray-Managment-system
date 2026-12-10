import "../styles/layout.css";
import "../styles/patientWebsite.css";
import "../styles/doctorWebsite.css";
import { tw } from "../utils/cssUtilities.js";
import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";



import { BsHospital, BsCalendar2Check, BsPeople, BsActivity, BsShieldLock, BsFileEarmarkMedical, BsCheckCircleFill, BsClockHistory } from "react-icons/bs";
import { FaUserMd, FaUserInjured, FaSignOutAlt, FaPhoneAlt, FaMapMarkerAlt, FaLock, FaShieldAlt, FaStethoscope, FaBars, FaTimes } from "react-icons/fa";
import { toast } from "react-toastify";
import ChatBox from "../components/ChatBox";
import DoctorNavbarBell from "../components/DoctorNavbarBell";

export default function Layout() {
  const user = JSON.parse(localStorage.getItem("user"));
  const navigate = useNavigate();
  const [guestRole, setGuestRole] = useState(() => localStorage.getItem("guestPortal") || "patient");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const switchGuestPortal = (nextRole) => {
    localStorage.setItem("guestPortal", nextRole);
    setGuestRole(nextRole);
    window.dispatchEvent(new Event("guestPortalChanged"));
    setMobileMenuOpen(false);
    navigate("/");
  };

  const requireLogin = (msg) => {
    toast.info(msg || "Please login to continue");
    navigate("/login");
  };

  const logout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    navigate("/");
  };

  // ─────────────────────────────────────────────────────────────
  // 0. PUBLIC / GUEST VIEW (PATIENT OR DOCTOR PORTAL)
  // ─────────────────────────────────────────────────────────────
  if (!user) {
    const isDocGuest = guestRole === "doctor";
    return (
      <div className={tw(isDocGuest ? "doctor-website-root" : "patient-website-root")}>
        <header className={tw(isDocGuest ? "doctor-navbar" : "practo-navbar")}>
          <div className={tw(isDocGuest ? "doctor-navbar-container" : "practo-navbar-container")}>
            <div
              className={tw(isDocGuest ? "doctor-brand" : "practo-brand")}
              onClick={() => navigate("/")}
              title="CareScribe Home"
            >
              <div className={tw(isDocGuest ? "doctor-brand-icon-box" : "practo-brand-icon-box")}>
                <BsHospital />
                <span className={tw("brand-glow-ring")}></span>
      </div>
              <div className={tw(isDocGuest ? "doctor-brand-text" : "practo-brand-text")}>
                <div className={tw(isDocGuest ? "doctor-brand-title" : "practo-brand-title")}>
                  <span className={tw("brand-main-practo")}>CareScribe</span>
                  <span className={tw(isDocGuest ? "brand-badge-doc" : "brand-badge-super")}>
                    {isDocGuest ? "DOCTOR" : "+ CLINICAL"}
                  </span>
      </div>
                <span className={tw("brand-sub-practo")}>
                  {isDocGuest ? "Clinical OPD & Practice Management" : "Modern Healthcare Portal"}
                </span>
      </div>
      </div>

            <div className={tw("practo-header-center flex-1 justify-center")} style={{ display: "flex", alignItems: "center", margin: "0 auto" }}>
              <nav className={tw(isDocGuest ? "doctor-nav-menu" : "practo-nav-menu")}>
                {isDocGuest ? (
                  <>
                    <NavLink to="/preview/doctor/appointments" className={({ isActive }) => tw(isActive ? "doctor-nav-link active" : "doctor-nav-link")}>
                      <BsCalendar2Check className={tw("nav-icon")} />
                      <span>Appointments</span>
                    </NavLink>
                    <NavLink to="/preview/doctor/ehr" className={({ isActive }) => tw(isActive ? "doctor-nav-link active" : "doctor-nav-link")}>
                      <FaUserInjured className={tw("nav-icon")} />
                      <span>Patient EHR</span>
                    </NavLink>
                    <NavLink to="/preview/doctor/history" className={({ isActive }) => tw(isActive ? "doctor-nav-link active" : "doctor-nav-link")}>
                      <BsClockHistory className={tw("nav-icon")} />
                      <span>Patient History</span>
                    </NavLink>
                  </>
                ) : (
                  <>
                    <NavLink to="/preview/patient/appointments" className={({ isActive }) => tw(isActive ? "practo-nav-link active" : "practo-nav-link")}>
                      <BsCalendar2Check className={tw("nav-icon")} />
                      <span>Appointments</span>
                    </NavLink>
                    <NavLink to="/preview/patient/notes" className={({ isActive }) => tw(isActive ? "practo-nav-link active" : "practo-nav-link")}>
                      <BsFileEarmarkMedical className={tw("nav-icon")} />
                      <span>Health Notes</span>
                    </NavLink>
                    <NavLink to="/preview/patient/profile" className={({ isActive }) => tw(isActive ? "practo-nav-link active" : "practo-nav-link")}>
                      <FaUserInjured className={tw("nav-icon")} />
                      <span>Health Profile</span>
                    </NavLink>
                  </>
                )}
              </nav>
            </div>

            <div className={tw("practo-nav-actions portal-header-actions")} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              {/* Portal Switcher: Choose Patient or Doctor */}
              <div
                className={tw("portal-switcher")}
                role="group"
                aria-label="Choose Portal"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  background: "#f1f5f9",
                  border: "1px solid #e2e8f0",
                  borderRadius: "10px",
                  padding: "3px",
                  gap: "2px",
                }}
              >
                <button
                  type="button"
                  onClick={() => switchGuestPortal("patient")}
                  style={{
                    padding: "5px 11px",
                    borderRadius: "7px",
                    border: "none",
                    fontSize: "12px",
                    fontWeight: "700",
                    cursor: "pointer",
                    background: !isDocGuest ? "#0284c7" : "transparent",
                    color: !isDocGuest ? "#ffffff" : "#475569",
                    transition: "all 0.15s ease",
                  }}
                >
                  Patient
                </button>
                <button
                  type="button"
                  onClick={() => switchGuestPortal("doctor")}
                  style={{
                    padding: "5px 11px",
                    borderRadius: "7px",
                    border: "none",
                    fontSize: "12px",
                    fontWeight: "700",
                    cursor: "pointer",
                    background: isDocGuest ? "#0284c7" : "transparent",
                    color: isDocGuest ? "#ffffff" : "#475569",
                    transition: "all 0.15s ease",
                  }}
                >
                  Doctor
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate("/login")}
                className={tw("doctor-logout-btn portal-auth-btn")}
                style={{
                  borderColor: "#bae6fd",
                  background: "#f0f9ff",
                  color: "#0284c7",
                }}
              >
                <span>Login</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("/register", { state: { role: isDocGuest ? "doctor" : "patient" } })}
                className={tw("doctor-logout-btn portal-auth-btn")}
                style={{
                  borderColor: "#0284c7",
                  background: "#0284c7",
                  color: "#ffffff",
                }}
              >
                <span>Sign Up</span>
              </button>
      </div>

            <button
              type="button"
              className={tw("mobile-menu-toggle")}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? <FaTimes /> : <FaBars />}
            </button>
      </div>

          {mobileMenuOpen && (
            <div className={tw("mobile-nav-drawer")}>
              <div className={tw("mobile-drawer-section")}>
                <span className={tw("mobile-drawer-label")}>Portal Mode</span>
                <div className={tw("mobile-portal-toggle")} role="group" aria-label="Choose Portal">
                  <button
                    type="button"
                    className={tw(!isDocGuest ? "active" : "")}
                    onClick={() => switchGuestPortal("patient")}
                  >
                    <FaUserInjured /> Patient
                  </button>
                  <button
                    type="button"
                    className={tw(isDocGuest ? "active" : "")}
                    onClick={() => switchGuestPortal("doctor")}
                  >
                    <FaUserMd /> Doctor
                  </button>
                </div>
              </div>

              <div className={tw("mobile-drawer-links")}>
                {isDocGuest ? (
                  <>
                    <NavLink to="/preview/doctor/appointments" onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => tw(isActive ? "mobile-drawer-link active" : "mobile-drawer-link")}>
                      <BsCalendar2Check /> <span>Appointments</span>
                    </NavLink>
                    <NavLink to="/preview/doctor/ehr" onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => tw(isActive ? "mobile-drawer-link active" : "mobile-drawer-link")}>
                      <FaUserInjured /> <span>Patient EHR</span>
                    </NavLink>
                    <NavLink to="/preview/doctor/history" onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => tw(isActive ? "mobile-drawer-link active" : "mobile-drawer-link")}>
                      <BsClockHistory /> <span>Patient History</span>
                    </NavLink>
                  </>
                ) : (
                  <>
                    <NavLink to="/preview/patient/appointments" onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => tw(isActive ? "mobile-drawer-link active" : "mobile-drawer-link")}>
                      <BsCalendar2Check /> <span>Appointments</span>
                    </NavLink>
                    <NavLink to="/preview/patient/notes" onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => tw(isActive ? "mobile-drawer-link active" : "mobile-drawer-link")}>
                      <BsFileEarmarkMedical /> <span>Health Notes</span>
                    </NavLink>
                    <NavLink to="/preview/patient/profile" onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => tw(isActive ? "mobile-drawer-link active" : "mobile-drawer-link")}>
                      <FaUserInjured /> <span>Health Profile</span>
                    </NavLink>
                  </>
                )}
              </div>

              <div className={tw("mobile-drawer-auth")}>
                <button
                  type="button"
                  className={tw("mobile-auth-btn secondary")}
                  onClick={() => { setMobileMenuOpen(false); navigate("/login"); }}
                >
                  Login
                </button>
                <button
                  type="button"
                  className={tw("mobile-auth-btn primary")}
                  onClick={() => { setMobileMenuOpen(false); navigate("/register", { state: { role: isDocGuest ? "doctor" : "patient" } }); }}
                >
                  Sign Up
                </button>
              </div>
            </div>
          )}
        </header>

        <main className={tw(isDocGuest ? "doctor-web-main" : "patient-web-main")}>
          <Outlet />
        </main>

        {/* Floating AI Healthcare ChatBot on Public Patient Pages */}
        {!isDocGuest && <ChatBox />}

              </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 1. PATIENT VIEW: PRACTO-STYLE CONSUMER HEALTHCARE WEBSITE
  // ─────────────────────────────────────────────────────────────
  if (user?.role === "patient") {
    return (
      <div className={tw("patient-website-root")}>
    

        {/* Ultra-Modern Glassmorphic Header & Navbar */}
        <header className={tw("practo-navbar")}>
          <div className={tw("practo-navbar-container")}>
            {/* 1. Left: Brand Logo */}
            <div className={tw("practo-brand")} onClick={() => navigate("/dashboard")} title="CareScribe Home">
              <div className={tw("practo-brand-icon-box")}>
                <BsHospital />
                <span className={tw("brand-glow-ring")}></span>
      </div>
              <div className={tw("practo-brand-text")}>
                <div className={tw("practo-brand-title")}>
                  <span className={tw("brand-main-practo")}>CareScribe</span>
                  <span className={tw("brand-badge-super")}>+ CLINICAL</span>
      </div>
                <span className={tw("brand-sub-practo")}>Modern Healthcare Portal</span>
      </div>
      </div>

            {/* 2. Center Pillar: Navigation Capsule */}
            <div className={tw("practo-header-center flex-1 justify-center")} style={{ display: "flex", alignItems: "center", margin: "0 auto" }}>
              <nav className={tw("practo-nav-menu")}>
                <NavLink 
                  to="/my-appointments" 
                  className={({ isActive }) => tw(isActive ? "practo-nav-link active" : "practo-nav-link")}
                >
                  <BsCalendar2Check className={tw("nav-icon")} />
                  <span>My Appointments</span>
                </NavLink>

                <NavLink 
                  to="/patient-notes" 
                  className={({ isActive }) => tw(isActive ? "practo-nav-link active" : "practo-nav-link")}
                >
                  <BsFileEarmarkMedical className={tw("nav-icon")} />
                  <span>Consultation Notes</span>
                </NavLink>
              </nav>
      </div>

            {/* 3. Right: Header User Controls */}
            <div className={tw("practo-nav-actions")}>
              <div 
                className={tw("practo-user-pill")}
                onClick={() => navigate("/patient-profile")}
                title="View your patient medical records & profile"
              >
                <div className={tw("practo-user-avatar")}>
                  {user?.name?.[0]?.toUpperCase() || "P"}
                  <span className={tw("user-online-dot")}></span>
      </div>
                <div className={tw("practo-user-meta")}>
                  <span className={tw("practo-user-name")}>{user?.name || "Patient"}</span>
                  <span className={tw("practo-user-badge")}>
                    
                  </span>
      </div>
      </div>

              <button className={tw("doctor-logout-btn")} onClick={logout} title="Log Out of Portal">
                <FaSignOutAlt />
                <span>Log out</span>
              </button>
      </div>

            <button
              type="button"
              className={tw("mobile-menu-toggle")}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? <FaTimes /> : <FaBars />}
            </button>
      </div>

          {mobileMenuOpen && (
            <div className={tw("mobile-nav-drawer")}>
              <div className={tw("mobile-drawer-links")}>
                <NavLink to="/my-appointments" onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => tw(isActive ? "mobile-drawer-link active" : "mobile-drawer-link")}>
                  <BsCalendar2Check /> <span>My Appointments</span>
                </NavLink>
                <NavLink to="/patient-notes" onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => tw(isActive ? "mobile-drawer-link active" : "mobile-drawer-link")}>
                  <BsFileEarmarkMedical /> <span>Consultation Notes</span>
                </NavLink>
              </div>

              <div className={tw("mobile-drawer-user-row")}>
                <div className={tw("mobile-drawer-user")} onClick={() => { setMobileMenuOpen(false); navigate("/patient-profile"); }}>
                  <div className={tw("practo-user-avatar")}>{user?.name?.[0]?.toUpperCase() || "P"}</div>
                  <span>{user?.name || "Patient"}</span>
                </div>
                <button type="button" className={tw("mobile-logout-btn")} onClick={() => { setMobileMenuOpen(false); logout(); }}>
                  <FaSignOutAlt /> <span>Log out</span>
                </button>
              </div>
            </div>
          )}
        </header>

        {/* Main Viewport */}
        <main className={tw("patient-web-main")}>
          <Outlet />
        </main>

        {/* User-Friendly Healthcare Patient Footer */}
        <footer className={tw("practo-footer")}>
          <div className={tw("practo-footer-container")}>
            {/* Col 1: CareScribe Platform Info */}
            <div className={tw("practo-footer-col")}>
              <div className={tw("practo-footer-brand")}>
                <div className={tw("practo-brand-icon-box")} style={{ width: 34, height: 34, fontSize: 16 }}>
                  <BsHospital />
      </div>
                <div>
                  <strong style={{ fontSize: "16px", color: "#0f172a" }}>CareScribe</strong>
                  <span className={tw("brand-badge-super")} style={{ marginLeft: "6px", fontSize: "9px" }}>+ CLINICAL</span>
      </div>
      </div>
              <p className={tw("footer-tagline")}>
                Next-generation digital outpatient healthcare portal connecting patients with verified medical specialists, smart clinic visits, and real-time electronic health records.
              </p>
              <div className={tw("footer-trust-chips")}>
                <span className={tw("footer-trust-chip")}>
                  <FaShieldAlt style={{ color: "#0284c7" }} /> ISO 27001 &amp; HIPAA Certified
                </span>
                <span className={tw("footer-trust-chip")}>
                  <FaLock style={{ color: "#10b981" }} /> 256-Bit Encrypted Health Vault
                </span>
      </div>
      </div>

            {/* Col 2: Unique Patient Navigation Links (Zero Duplicates!) */}
            <div className={tw("practo-footer-col")}>
              <h4>Patient Care Desk</h4>
              <ul className={tw("practo-footer-links")}>
                <li><NavLink to="/dashboard">Dashboard Overview</NavLink></li>
                <li><NavLink to="/my-appointments">My Appointments</NavLink></li>
                <li><NavLink to="/patient-doctors">Find &amp; Book Doctor</NavLink></li>
                <li><NavLink to="/find-clinics">Explore OPD Clinics</NavLink></li>
                <li><NavLink to="/patient-notes">Consultation Notes</NavLink></li>
                <li><NavLink to="/patient-profile">My Health Profile</NavLink></li>
              </ul>
      </div>

            {/* Col 3: Clinical Care Resources */}
            <div className={tw("practo-footer-col")}>
              <h4>Clinical Features</h4>
              <ul className={tw("practo-footer-links")}>
                <li><span>Verified OPD Specialists</span></li>
                <li><span>Real-time Doctor Availability</span></li>
                <li><span>Digital Prescriptions &amp; Notes</span></li>
                <li><span>Automated Visit Reminders</span></li>
                <li><span>Google Calendar Sync</span></li>
              </ul>
      </div>

            {/* Col 4: 24/7 Patient Helpdesk */}
            <div className={tw("practo-footer-col")}>
              <h4>Patient Support</h4>
              <div className={tw("footer-helpline-card")}>
                <div className={tw("helpline-card-badge")}>
                  <FaPhoneAlt /> Live Care Hotline
      </div>
                <div className={tw("helpline-phone")}>1800-CARE-SCRIBE</div>
                <div className={tw("helpline-email")}>care@carescribe.com</div>
                <div className={tw("helpline-hours")}>Available 24/7 • Dedicated Support Desk</div>
      </div>
      </div>
      </div>

          <div className={tw("practo-footer-bottom")}>
            <div className={tw("footer-bottom-inner")}>
              <p>© {new Date().getFullYear()} CareScribe Technologies. All rights reserved.</p>
              <div className={tw("footer-system-status")}>
                <span className={tw("system-status-dot")}></span>
                <span>System Operational • All Clinical Services Live</span>
      </div>
      </div>
      </div>
        </footer>

        {/* Floating AI Healthcare ChatBot */}
        <ChatBox />
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 2. DOCTOR VIEW: PRACTO PRO & NEXOPD HEALTHCARE WEBSITE
  // ─────────────────────────────────────────────────────────────
  if (user?.role === "doctor") {
    return (
      <div className={tw("doctor-website-root")}>
        {/* Practo Pro & NexOPD-inspired Glassmorphic Header & Navbar */}
        <header className={tw("doctor-navbar")}>
          <div className={tw("doctor-navbar-container")}>
            {/* Brand Logo */}
            <div className={tw("doctor-brand")} onClick={() => navigate("/dashboard")} title="CareScribe Practice Home">
              <div className={tw("doctor-brand-icon-box")}>
                <BsHospital />
                <span className={tw("brand-glow-ring")}></span>
      </div>
              <div className={tw("doctor-brand-text")}>
                <div className={tw("doctor-brand-title")}>
                  <span className={tw("brand-main-practo")}>CareScribe</span>
                  <span className={tw("brand-badge-doc")}>DOCTOR</span>
      </div>
                <span className={tw("brand-sub-practo")}>Clinical OPD &amp; Practice Management</span>
      </div>
      </div>

            {/* Doctor Navigation Menu */}
            <div className={tw("practo-header-center flex-1 justify-center")} style={{ display: "flex", alignItems: "center", margin: "0 auto" }}>
              <nav className={tw("doctor-nav-menu")}>
                <NavLink 
                  to="/appointments" 
                  className={({ isActive }) => tw(isActive ? "doctor-nav-link active" : "doctor-nav-link")}
                >
                  <BsCalendar2Check className={tw("nav-icon")} />
                  <span>Appointments</span>
                </NavLink>

                <NavLink 
                  to="/patients-details" 
                  className={({ isActive }) => tw(isActive ? "doctor-nav-link active" : "doctor-nav-link")}
                >
                  <FaUserInjured className={tw("nav-icon")} />
                  <span>Patient EHR &amp; Analysis</span>
                </NavLink>

                <NavLink 
                  to="/patient-history" 
                  className={({ isActive }) => tw(isActive ? "doctor-nav-link active" : "doctor-nav-link")}
                >
                  <BsClockHistory className={tw("nav-icon")} />
                  <span>Patient History</span>
                </NavLink>

                <NavLink 
                  to="/opd-management" 
                  className={({ isActive }) => tw(isActive ? "doctor-nav-link active" : "doctor-nav-link")}
                >
                  <BsHospital className={tw("nav-icon")} />
                  <span>OPD Management</span>
                </NavLink>
              </nav>
            </div>

            {/* Right Actions: Notifications Bell, Doctor Profile Pill & Sign Out */}
            <div className={tw("doctor-nav-actions")}>
              <DoctorNavbarBell />

              <div 
                className={tw("doctor-user-pill")}
                onClick={() => navigate("/doctor-profile")}
                title={`Doctor Practice Profile: Dr. ${user?.name}`}
              >
                <div className={tw("doctor-user-avatar")}>
                  {user?.name?.[0]?.toUpperCase() || "D"}
                  <span className={tw("user-online-dot")}></span>
      </div>
                <div className={tw("doctor-user-meta")}>
                  <span className={tw("doctor-user-name")}>Dr. {user?.name || "Doctor"}</span>
                  <span className={tw("doctor-user-badge")}>
                    
                  </span>
      </div>
      </div>

              <button className={tw("doctor-logout-btn")} onClick={logout} title="Log Out of Portal">
                <FaSignOutAlt />
                <span>Log out</span>
              </button>
      </div>

            <div className={tw("mobile-doc-controls")}>
              <DoctorNavbarBell />
              <button
                type="button"
                className={tw("mobile-menu-toggle")}
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
              >
                {mobileMenuOpen ? <FaTimes /> : <FaBars />}
              </button>
            </div>
      </div>

          {mobileMenuOpen && (
            <div className={tw("mobile-nav-drawer")}>
              <div className={tw("mobile-drawer-links")}>
                <NavLink to="/appointments" onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => tw(isActive ? "mobile-drawer-link active" : "mobile-drawer-link")}>
                  <BsCalendar2Check /> <span>Appointments</span>
                </NavLink>
                <NavLink to="/patients-details" onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => tw(isActive ? "mobile-drawer-link active" : "mobile-drawer-link")}>
                  <FaUserInjured /> <span>Patient EHR &amp; Analysis</span>
                </NavLink>
                <NavLink to="/patient-history" onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => tw(isActive ? "mobile-drawer-link active" : "mobile-drawer-link")}>
                  <BsClockHistory /> <span>Patient History</span>
                </NavLink>
                <NavLink to="/opd-management" onClick={() => setMobileMenuOpen(false)} className={({ isActive }) => tw(isActive ? "mobile-drawer-link active" : "mobile-drawer-link")}>
                  <BsHospital /> <span>OPD Management</span>
                </NavLink>
              </div>

              <div className={tw("mobile-drawer-user-row")}>
                <div className={tw("mobile-drawer-user")} onClick={() => { setMobileMenuOpen(false); navigate("/doctor-profile"); }}>
                  <div className={tw("doctor-user-avatar")}>{user?.name?.[0]?.toUpperCase() || "D"}</div>
                  <span>Dr. {user?.name || "Doctor"}</span>
                </div>
                <button type="button" className={tw("mobile-logout-btn")} onClick={() => { setMobileMenuOpen(false); logout(); }}>
                  <FaSignOutAlt /> <span>Log out</span>
                </button>
              </div>
            </div>
          )}
        </header>

        {/* Main Viewport for Doctor */}
        <main className={tw("doctor-web-main")}>
          <Outlet />
        </main>

        {/* User-Friendly Healthcare Doctor Footer */}
        <footer className={tw("doctor-footer")}>
          <div className={tw("doctor-footer-container")}>
            {/* Col 1: Doctor Practice Pro Info */}
            <div className={tw("doctor-footer-col")}>
              <div className={tw("doctor-footer-brand")}>
                <div className={tw("doctor-brand-icon-box")} style={{ width: 34, height: 34, fontSize: 16 }}>
                  <BsHospital />
      </div>
                <div>
                  <strong style={{ fontSize: "16px", color: "#0f172a" }}>CareScribe</strong>
                  <span className={tw("brand-badge-doc")} style={{ marginLeft: "6px", fontSize: "9px" }}>DOCTOR</span>
      </div>
      </div>
              <p className={tw("footer-tagline")}>
                Clinical practice portal empowering attending physicians with smart OPD scheduling, AI consultation transcription, and electronic health records.
              </p>
              <div className={tw("footer-trust-chips")}>
                <span className={tw("footer-trust-chip")}>
                  <FaShieldAlt style={{ color: "#0284c7" }} /> Clinical HIPAA Compliance
                </span>
                <span className={tw("footer-trust-chip")}>
                  <FaLock style={{ color: "#10b981" }} /> 256-Bit Encrypted EHR Vault
                </span>
      </div>
      </div>

            {/* Col 2: Unique Doctor Workspace Links (Zero Duplicates!) */}
            <div className={tw("doctor-footer-col")}>
              <h4>Doctor Workspace</h4>
              <ul className={tw("doctor-footer-links")}>
                <li><NavLink to="/dashboard">Practice Overview &amp; KPIs</NavLink></li>
                <li><NavLink to="/appointments">Consultation Schedule &amp; Slots</NavLink></li>
                <li><NavLink to="/patients-details">Patient EHR Directory</NavLink></li>
                <li><NavLink to="/doctor-profile">My Doctor Profile &amp; OPD</NavLink></li>
              </ul>
      </div>

            {/* Col 3: Clinical Operations Standards */}
            <div className={tw("doctor-footer-col")}>
              <h4>Clinical Operations</h4>
              <ul className={tw("doctor-footer-links")}>
                <li><span>AI SOAP Notes Generation</span></li>
                <li><span>OPD Queue &amp; Patient Check-in</span></li>
                <li><span>Digital Rx &amp; Diagnosis Filing</span></li>
                <li><span>Automated Follow-up Alerts</span></li>
                <li><span>Clinical Tele-consultation</span></li>
              </ul>
      </div>

            {/* Col 4: Physician Support Desk */}
            <div className={tw("doctor-footer-col")}>
              <h4>Physician Support Desk</h4>
              <div className={tw("footer-helpline-card")}>
                <div className={tw("helpline-card-badge")}>
                  <FaPhoneAlt /> Priority Doctor Line
      </div>
                <div className={tw("helpline-phone")}>1800-CARE-SCRIBE</div>
                <div className={tw("helpline-email")}>doctorsupport@carescribe.com</div>
                <div className={tw("helpline-hours")}>Dedicated Clinical IT Desk • 24/7</div>
      </div>
      </div>
      </div>

          <div className={tw("doctor-footer-bottom")}>
            <div className={tw("footer-bottom-inner")}>
              <p>© {new Date().getFullYear()} CareScribe Technologies. All rights reserved.</p>
              <div className={tw("footer-system-status")}>
                <span className={tw("system-status-dot")}></span>
                <span>Doctor Portal Online • Encrypted Clinical Vault</span>
      </div>
      </div>
      </div>
        </footer>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // 3. ADMIN VIEW: DASHBOARD WORKSPACE (UNCHANGED)
  // ─────────────────────────────────────────────────────────────
  return (
    <div className={tw("clinic-workspace")}>
      
      {/* ── LEFT CLINIC SIDEBAR ── */}
      <aside className={tw("clinic-sidebar")}>
        {/* Brand Logo */}
        <div className={tw("sidebar-brand")} onClick={() => navigate("/dashboard")}>
          <div className={tw("brand-icon-box")}>
            <BsHospital />
      </div>
          <div className={tw("brand-name-box")}>
            <span className={tw("brand-company")}>CareScribe</span>
            <span className={tw("brand-dept")}>Clinical Portal</span>
      </div>
      </div>

        {/* Sidebar Navigation */}
        <nav className={tw("sidebar-nav")}>
          <div className={tw("nav-group-label")}>General</div>
          <NavLink to="/dashboard" className={({ isActive }) => tw(isActive ? "sidebar-link active" : "sidebar-link")}>
            <BsActivity className={tw("link-icon")} />
            <span>Workspace</span>
          </NavLink>

          {user?.role === "admin" && (
            <>
              <div className={tw("nav-group-label")}>Management</div>
              <NavLink to="/patients" className={({ isActive }) => tw(isActive ? "sidebar-link active" : "sidebar-link")}>
                <FaUserInjured className={tw("link-icon")} />
                <span>Patients Directory</span>
              </NavLink>
              <NavLink to="/doctors" className={({ isActive }) => tw(isActive ? "sidebar-link active" : "sidebar-link")}>
                <FaUserMd className={tw("link-icon")} />
                <span>Medical Staff</span>
              </NavLink>
              <NavLink to="/appointments" className={({ isActive }) => tw(isActive ? "sidebar-link active" : "sidebar-link")}>
                <BsCalendar2Check className={tw("link-icon")} />
                <span>Appointments</span>
              </NavLink>
              <NavLink to="/patients-details" className={({ isActive }) => tw(isActive ? "sidebar-link active" : "sidebar-link")}>
                <BsPeople className={tw("link-icon")} />
                <span>Analysis</span>
              </NavLink>
            </>
          )}

          {user?.role === "doctor" && (
            <>
              <div className={tw("nav-group-label")}>Clinical</div>
              <NavLink to="/appointments" className={({ isActive }) => tw(isActive ? "sidebar-link active" : "sidebar-link")}>
                <BsCalendar2Check className={tw("link-icon")} />
                <span>Schedule Calendar</span>
              </NavLink>
              <NavLink to="/patients-details" className={({ isActive }) => tw(isActive ? "sidebar-link active" : "sidebar-link")}>
                <FaUserInjured className={tw("link-icon")} />
                <span>My Patient List</span>
              </NavLink>
              <NavLink to="/patient-history" className={({ isActive }) => tw(isActive ? "sidebar-link active" : "sidebar-link")}>
                <BsClockHistory className={tw("link-icon")} />
                <span>Patient History</span>
              </NavLink>
            </>
          )}
           {user?.role === "patient" && (
            <>
              <div className={tw("nav-group-label")}>Patient Desk</div>
              <NavLink to="/find-clinics" className={({ isActive }) => tw(isActive ? "sidebar-link active" : "sidebar-link")}>
                <BsHospital className={tw("link-icon")} />
                <span>Find Clinics by City</span>
              </NavLink>
              <NavLink to="/patient-profile" className={({ isActive }) => tw(isActive ? "sidebar-link active" : "sidebar-link")}>
                <BsShieldLock className={tw("link-icon")} />
                <span>My Health Profile</span>
              </NavLink>
              <NavLink to="/patient-doctors" className={({ isActive }) => tw(isActive ? "sidebar-link active" : "sidebar-link")}>
                <FaUserMd className={tw("link-icon")} />
                <span>Find & Book Doctor</span>
              </NavLink>
              <NavLink to="/patient-notes" className={({ isActive }) => tw(isActive ? "sidebar-link active" : "sidebar-link")}>
                <BsFileEarmarkMedical className={tw("link-icon")} />
                <span>Consultation Notes</span>
              </NavLink>
            </>
          )}
        </nav>

        {/* Sidebar User Profile Footer */}
        <div className={tw("sidebar-profile-footer")}>
          <div className={tw("user-profile-summary")}>
            <div className={tw("user-avatar-initial")}>
              {user?.name?.[0]?.toUpperCase() || "U"}
      </div>
            <div className={tw("user-profile-meta")}>
              <span className={tw("user-profile-name")}>{user?.name || "User"}</span>
              <span className={tw("user-profile-role")}>{user?.role}</span>
      </div>
      </div>
      </div>
      </aside>

      {/* ── RIGHT VIEWPORT ── */}
      <div className={tw("clinic-viewport")}>
        
        {/* Top Header Bar */}
        <header className={tw("clinic-topbar")}>
          <div className={tw("topbar-search-bar")}>
            <span className={tw("topbar-status-indicator")}>
              <span className={tw("pulse-dot")}></span>
              <span>HMS Operational • Clinical Services</span>
            </span>
      </div>

          <div className={tw("topbar-actions")}>
            <button className={tw("topbar-logout-btn")} onClick={logout}>
              <FaSignOutAlt />
              <span>Log out</span>
            </button>
      </div>
        </header>

        {/* Main Content Area */}
        <main className={tw("clinic-main-content")}>
          <Outlet />
        </main>
      </div>

    </div>
  );
}
