import { BrowserRouter, Routes, Route } from "react-router-dom";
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
import CustomCursor from "./components/CustomCursor";

function App() {
  return (
    
    <BrowserRouter>
      <CustomCursor />
      <ToastContainer />

      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard/>} />
          <Route path="/patients" element={<Patients />} />
          <Route path="/doctors" element={<Doctors />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/patient-doctors" element={<PatientDoctors />} />
          <Route path="/find-clinics" element={<FindClinics />} />
          <Route path="/patients-details" element={<PatientsDetails />} />
          <Route path="/patient-profile" element={<PatientProfile />} />
          <Route path="/my-appointments" element={<PatientAppointments />} />
          <Route path="/patient-notes" element={<PatientNotesPage />} />
          <Route path="/doctor-profile" element={<DoctorProfile />} />
          <Route path="/patient-history" element={<DoctorPatientHistory />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;