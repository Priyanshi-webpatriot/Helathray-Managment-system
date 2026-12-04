import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Patients from "./pages/Patients";
import Register from "./pages/Register";
import Doctors from "./pages/Doctors";
import Appointments from "./pages/Appointments";
import PatientsDetails from "./pages/PatientsDetails";
import Layout from "./pages/Layout";
import "./index.css";
import PatientDoctors from "./pages/PatientDoctors";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import PatientProfile from "./pages/PatientProfile";
import PatientAppointments from "./pages/PatientAppointments";
import PatientNotesPage from "./pages/PatientNotesPage";
import FindClinics from "./pages/FindClinics";
import DoctorProfile from "./pages/DoctorProfile";
import DoctorPatientHistory from "./pages/DoctorPatientHistory";
import GuestFeaturePreview from "./pages/GuestFeaturePreview";
import CustomCursor from "./components/CustomCursor";

const RequireAuth = ({ children }) => {
  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user") || "null");
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

function App() {
  return (
    
    <BrowserRouter>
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
          <Route path="/patients" element={<RequireAuth><Patients /></RequireAuth>} />
          <Route path="/doctors" element={<RequireAuth><Doctors /></RequireAuth>} />
          <Route path="/appointments" element={<RequireAuth><Appointments /></RequireAuth>} />
          <Route path="/patients-details" element={<RequireAuth><PatientsDetails /></RequireAuth>} />
          <Route path="/patient-profile" element={<RequireAuth><PatientProfile /></RequireAuth>} />
          <Route path="/my-appointments" element={<RequireAuth><PatientAppointments /></RequireAuth>} />
          <Route path="/patient-notes" element={<RequireAuth><PatientNotesPage /></RequireAuth>} />
          <Route path="/doctor-profile" element={<RequireAuth><DoctorProfile /></RequireAuth>} />
          <Route path="/patient-history" element={<RequireAuth><DoctorPatientHistory /></RequireAuth>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;