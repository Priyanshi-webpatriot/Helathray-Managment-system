import { useEffect, useLayoutEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import API from "./api";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Patients from "./pages/Patients";
import Register from "./pages/Register";
import Doctors from "./pages/Doctors";
import Appointments from "./pages/Appointments";
import PatientsDetails from "./pages/PatientsDetails";
import Layout from "./pages/Layout";

import PatientDoctors from "./pages/PatientDoctors";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./styles/designSystem.css";
import PatientProfile from "./pages/PatientProfile";
import PatientAppointments from "./pages/PatientAppointments";
import PatientNotesPage from "./pages/PatientNotesPage";
import FindClinics from "./pages/FindClinics";
import DoctorProfile from "./pages/DoctorProfile";
import DoctorPatientHistory from "./pages/DoctorPatientHistory";
import GuestFeaturePreview from "./pages/GuestFeaturePreview";
import OpdManagement from "./pages/OpdManagement";
import CustomCursor from "./components/CustomCursor";

const RequireAuth = ({ children, roles }) => {
  const token = localStorage.getItem("token");
  const [verifiedUser, setVerifiedUser] = useState(() => {
    if (!token) return null;
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });
  const [checking, setChecking] = useState(Boolean(token));

  useEffect(() => {
    if (!token) {
      setVerifiedUser(null);
      setChecking(false);
      return;
    }
    let cancelled = false;
    API.get("/auth/me")
      .then((res) => {
        if (!cancelled && res.data?.role) {
          setVerifiedUser(res.data);
          localStorage.setItem("user", JSON.stringify(res.data));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setVerifiedUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!token || (!checking && !verifiedUser)) {
    return <Navigate to="/login" replace />;
  }
  if (checking && !verifiedUser) {
    return null;
  }
  if (roles && verifiedUser?.role && !roles.includes(verifiedUser.role.toLowerCase())) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

function ScrollToTop() {
  const { pathname, search, hash } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    document.querySelectorAll("main").forEach((main) => {
      main.scrollTop = 0;
      main.scrollLeft = 0;
    });
  }, [pathname, search, hash]);

  return null;
}

function App() {
  return (
    
    <BrowserRouter>
      <ScrollToTop />
      <CustomCursor />
      <ToastContainer />

      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/patient-doctors" element={<PatientDoctors />} />
          <Route path="/find-clinics" element={<FindClinics />} />
          <Route path="/preview/:portal/:feature" element={<GuestFeaturePreview />} />
          <Route path="/patients" element={<RequireAuth roles={["admin", "doctor"]}><Patients /></RequireAuth>} />
          <Route path="/doctors" element={<RequireAuth roles={["admin"]}><Doctors /></RequireAuth>} />
          <Route path="/appointments" element={<RequireAuth roles={["admin", "doctor"]}><Appointments /></RequireAuth>} />
          <Route path="/patients-details" element={<RequireAuth roles={["admin", "doctor"]}><PatientsDetails /></RequireAuth>} />
          <Route path="/patient-profile" element={<RequireAuth roles={["patient"]}><PatientProfile /></RequireAuth>} />
          <Route path="/my-appointments" element={<RequireAuth roles={["patient"]}><PatientAppointments /></RequireAuth>} />
          <Route path="/patient-notes" element={<RequireAuth roles={["patient"]}><PatientNotesPage /></RequireAuth>} />
          <Route path="/doctor-profile" element={<RequireAuth roles={["doctor", "admin"]}><DoctorProfile /></RequireAuth>} />
          <Route path="/patient-history" element={<RequireAuth roles={["doctor", "admin"]}><DoctorPatientHistory /></RequireAuth>} />
          <Route path="/opd-management" element={<RequireAuth roles={["doctor", "admin"]}><OpdManagement /></RequireAuth>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
