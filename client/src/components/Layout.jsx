import "../styles/layout.css";
import { tw } from "../utils/cssUtilities.js";
import { Link, Outlet, useNavigate } from "react-router-dom";

import { BsHospital } from "react-icons/bs";

export default function Layout() {
  const user = JSON.parse(localStorage.getItem("user"));
  const navigate = useNavigate();

  const logout = () => {
    localStorage.removeItem("user");
    navigate("/");
  };

  return (
    <div className={tw("layout")}>

      {/* SIDEBAR */}
      <div className={tw("sidebar")}>
        <h2 style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <BsHospital /> Health System
        </h2>

        <div className={tw("menu")}>
          <Link to="/dashboard">Dashboard</Link>

          {user?.role === "admin" && (
            <>
              <Link to="/patients">Patients</Link>
              <Link to="/doctors">Doctors</Link>
              <Link to="/appointments">Appointments</Link>
            </>
          )}

          {user?.role === "doctor" && (
            <Link to="/appointments">Appointments</Link>
          )}

          {user?.role === "patient" && (
            <Link to="/appointments">Book Appointment</Link>
          )}
        </div>
      </div>

      {/* CONTENT */}
      <div className={tw("content")}>

        {/* TOP BAR */}
        <div className={tw("topbar")}>
          <h1>Welcome, {user?.name}</h1>
          <button className={tw("logout-btn")} onClick={logout}>
            Logout
          </button>
        </div>

        {/* PAGE CONTENT */}
        <Outlet />
      </div>

    </div>
  );
}