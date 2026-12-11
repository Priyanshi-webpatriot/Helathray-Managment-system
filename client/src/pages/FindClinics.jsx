import "../styles/patientWebsite.css";
import "../styles/patientDoctors.css";
import { tw } from "../utils/cssUtilities.js";
import { useEffect, useState, useMemo } from "react";
import API from "../api";
import { toast } from "react-toastify";
import CustomSelect from "../components/CustomSelect";
import { useNavigate, useLocation } from "react-router-dom";
import {
  FaSearch,
  FaMapMarkerAlt,
  FaChevronLeft,
  FaChevronRight,
  FaCheckCircle,
  FaTimes,
  FaUndo,
  FaHospital,
  FaUserMd,
  FaCalendarAlt,
  FaClock,
  FaPhoneAlt,
  FaMedkit,
  FaAward
} from "react-icons/fa";
import {
  generateDoctorSlots,
  isSlotPastForToday,
  getTodayDateStr
} from "../utils/slotHelper";


export default function FindClinics() {
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const initialSearch = queryParams.get("search") || "";
  const initialSpec = queryParams.get("specialization") || "All Specializations";
  const initialCity = queryParams.get("city") || "All Cities";

  // Filter States
  const [searchNameInput, setSearchNameInput] = useState(initialSearch);
  const [selectedSpecialty, setSelectedSpecialty] = useState(initialSpec);
  const [selectedCity, setSelectedCity] = useState(initialCity);

  // Active Applied Filters
  const [appliedFilters, setAppliedFilters] = useState({
    searchName: initialSearch,
    specialization: initialSpec,
    city: initialCity
  });

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const clinicsPerPage = 6;

  // Dynamic Clinics Data fetched directly from database
  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal View Clinic
  const [activeClinic, setActiveClinic] = useState(null);

  // Slot Booking State inside Modal
  const [bookingDate, setBookingDate] = useState("");
  const [bookingTime, setBookingTime] = useState("");
  const [bookedSlots, setBookedSlots] = useState([]);
  const [shiftSlots, setShiftSlots] = useState([]);
  const [hasOpdSchedules, setHasOpdSchedules] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const user = JSON.parse(localStorage.getItem("user") || "null");

  // Dynamically compute available slots: prefer day-wise OPD shift slots if configured
  const dynamicSlots = useMemo(() => {
    if (hasOpdSchedules) return shiftSlots;
    if (!activeClinic?.timing) return [];
    return generateDoctorSlots(activeClinic.timing);
  }, [hasOpdSchedules, shiftSlots, activeClinic?.timing]);

  // Fetch booked slots + day-wise OPD shift slots for the selected clinic doctor on the selected date
  useEffect(() => {
    if (!activeClinic || !bookingDate) {
      setBookedSlots([]);
      setShiftSlots([]);
      setHasOpdSchedules(false);
      return;
    }

    const docId = activeClinic.doctorId || activeClinic.id;
    let isCancelled = false;
    setLoadingSlots(true);

    API.get(`/patient-appointments/booked-slots?doctorId=${docId}&date=${bookingDate}`)
      .then((res) => {
        if (!isCancelled) {
          setBookedSlots(res.data?.bookedSlots || []);
          setHasOpdSchedules(Boolean(res.data?.hasOpdSchedules));
          setShiftSlots(Array.isArray(res.data?.shiftSlots) ? res.data.shiftSlots : []);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch doctor booked slots:", err);
        if (!isCancelled) {
          setBookedSlots([]);
          setShiftSlots([]);
          setHasOpdSchedules(false);
        }
      })
      .finally(() => {
        if (!isCancelled) setLoadingSlots(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [activeClinic, bookingDate]);

  // Fetch doctors & clinics dynamically from API with 0 static fallback
  const fetchDoctorsAndClinics = async () => {
    try {
      setLoading(true);
      const res = await API.get("/doctors");
      const fetchedDocs = res.data || [];

      const mappedClinics = fetchedDocs.map((doc) => {
        const docNameClean = doc.name ? doc.name.replace(/^Dr\.?\s*/i, "") : "Doctor";
        const clinicTitle = doc.clinicName || (doc.name ? `${docNameClean}'s Clinic` : "Medical Clinic");
        const firstChar = clinicTitle ? clinicTitle[0].toUpperCase() : "C";

        return {
          id: doc.id,
          name: clinicTitle,
          doctorName: doc.name ? (doc.name.startsWith("Dr") ? doc.name : `Dr. ${doc.name}`) : "Doctor",
          specialty: doc.specialty || "General Medicine",
          city: doc.city || "Unspecified City",
          state: doc.state || "",
          address: doc.address || (doc.city ? `${doc.city}${doc.state ? `, ${doc.state}` : ''}` : "Address not provided"),
          rating: doc.rating ? parseFloat(doc.rating) : 4.8,
          experience: doc.experience ? (doc.experience.toString().includes("Years") ? doc.experience : `${doc.experience} Years`) : "N/A",
          mobile: doc.mobile || "Direct Contact",
          initial: firstChar,
          timing: doc.timing || "09:00 AM - 08:00 PM",
          doctorId: doc.id
        };
      });

      setClinics(mappedClinics);
    } catch (error) {
      console.error("Failed to fetch clinics/doctors:", error);
      toast.error("Failed to load doctor clinics from database.");
      setClinics([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctorsAndClinics();
  }, []);

  // Dynamically extract unique cities strictly from real registered doctors in database
  const dynamicCitiesList = useMemo(() => {
    const citiesFromDB = clinics.map((c) => c.city).filter(Boolean);
    const uniqueCities = Array.from(new Set(citiesFromDB));
    return ["All Cities", ...uniqueCities];
  }, [clinics]);

  // Dynamically extract unique specializations strictly from real registered doctors in database
  const dynamicSpecializationsList = useMemo(() => {
    const specsFromDB = clinics.map((c) => c.specialty).filter(Boolean);
    const uniqueSpecs = Array.from(new Set(specsFromDB));
    return ["All Specializations", ...uniqueSpecs];
  }, [clinics]);

  // Handle Apply Filters
  const handleApplyFilters = () => {
    setAppliedFilters({
      searchName: searchNameInput,
      specialization: selectedSpecialty,
      city: selectedCity
    });
    setCurrentPage(1);

    // Sync URL parameters
    const params = new URLSearchParams();
    if (searchNameInput) params.set("search", searchNameInput);
    if (selectedSpecialty && selectedSpecialty !== "All Specializations") {
      params.set("specialization", selectedSpecialty);
    }
    if (selectedCity && selectedCity !== "All Cities") {
      params.set("city", selectedCity);
    }
    navigate(`/find-clinics?${params.toString()}`, { replace: true });
  };

  // Handle Reset All
  const handleResetAll = () => {
    setSearchNameInput("");
    setSelectedSpecialty("All Specializations");
    setSelectedCity("All Cities");
    setAppliedFilters({
      searchName: "",
      specialization: "All Specializations",
      city: "All Cities"
    });
    setCurrentPage(1);
    navigate("/find-clinics", { replace: true });
  };

  // Filter logic applied strictly on real database clinic records
  const filteredClinics = clinics.filter((c) => {
    const { searchName, specialization, city } = appliedFilters;

    const matchesName =
      !searchName ||
      c.name.toLowerCase().includes(searchName.toLowerCase()) ||
      c.doctorName.toLowerCase().includes(searchName.toLowerCase()) ||
      c.address.toLowerCase().includes(searchName.toLowerCase());

    const matchesSpec =
      !specialization ||
      specialization === "All Specializations" ||
      c.specialty.toLowerCase() === specialization.toLowerCase();

    const matchesCity =
      !city ||
      city === "All Cities" ||
      c.city.toLowerCase() === city.toLowerCase();

    return matchesName && matchesSpec && matchesCity;
  });

  // Pagination Calculation
  const indexOfLastClinic = currentPage * clinicsPerPage;
  const indexOfFirstClinic = indexOfLastClinic - clinicsPerPage;
  const currentClinics = filteredClinics.slice(indexOfFirstClinic, indexOfLastClinic);
  const totalPages = Math.ceil(filteredClinics.length / clinicsPerPage) || 1;

  // Handle Book Appointment inside View Clinic Modal
  const handleBookAppointment = async () => {
    if (!user) {
      toast.warning("Please login as a patient to book an appointment");
      navigate("/login");
      return;
    }

    if (!bookingDate) {
      toast.warning("Please select a preferred consultation date");
      return;
    }

    const todayStr = getTodayDateStr();
    if (bookingDate < todayStr) {
      toast.error("Cannot book an appointment for a past date. Please select today or a future date.");
      return;
    }

    if (!bookingTime) {
      toast.warning("Please select a time slot");
      return;
    }

    if (isSlotPastForToday(bookingDate, bookingTime)) {
      toast.error("Cannot book an appointment for a past time slot. Please select an upcoming slot.");
      return;
    }

    if (bookedSlots.includes(bookingTime)) {
      toast.error("This time slot has already been booked. Please choose a different slot.");
      return;
    }

    try {
      setIsSubmitting(true);
      await API.post(
        "/patient-appointments/book",
        {
          doctorId: activeClinic.doctorId || activeClinic.id,
          date: bookingDate,
          time: bookingTime
        },
        {
          headers: {
            role: user.role,
            userid: user.id
          }
        }
      );

      toast.success(`Appointment successfully booked with ${activeClinic.name}!`);
      setActiveClinic(null);
      setBookingDate("");
      setBookingTime("");
      setBookedSlots([]);
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.error || "Failed to book appointment. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={tw("find-clinics-page-container")}>
      {/* ── TOP HERO BANNER (HEALTHRAY BLUE THEME) ── */}
      <div className={tw("find-clinics-hero")}>
        <div className={tw("find-clinics-hero-inner")}>
          <div className={tw("find-clinics-hero-badge")}>
            <FaHospital /> CLINIC &amp; OPD DIRECTORY
          </div>
          <h1 className={tw("find-clinics-hero-title")}>
            Find Registered Clinics &amp; OPDs by Location &amp; Specialization
          </h1>
          <p className={tw("find-clinics-hero-sub")}>
            Browse verified medical clinics by area, filter by registered specialties, and schedule in-clinic consultations.
          </p>
        </div>
      </div>

      {/* ── MAIN DYNAMIC FILTER CARD ── */}
      <div className={tw("find-clinics-filter-card")}>
        <div className={tw("filter-inputs-grid")}>
          {/* SEARCH BY NAME OR AREA */}
          <div className={tw("filter-field-group")}>
            <label className={tw("filter-field-label")}>SEARCH BY NAME OR AREA</label>
            <div className={tw("filter-input-wrap")}>
              <FaSearch className={tw("filter-input-icon")} />
              <input
                type="text"
                className={tw("filter-text-input")}
                placeholder="Clinic name or area..."
                value={searchNameInput}
                onChange={(e) => setSearchNameInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleApplyFilters()}
                style={{ border: "none", boxShadow: "none", background: "transparent" }}
              />
              {searchNameInput && (
                <button
                  type="button"
                  className={tw("filter-clear-icon-btn")}
                  onClick={() => setSearchNameInput("")}
                >
                  <FaTimes />
                </button>
              )}
            </div>
          </div>

          {/* SPECIALIZATION DROPDOWN (100% DYNAMIC FROM DB) */}
          <div className={tw("filter-field-group")}>
            <label className={tw("filter-field-label")}>SPECIALIZATION</label>
            <CustomSelect
              value={selectedSpecialty}
              onChange={(e) => setSelectedSpecialty(e.target.value)}
            >
              {dynamicSpecializationsList.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </CustomSelect>
          </div>

          {/* CITY DROPDOWN (100% DYNAMIC FROM DB) */}
          <div className={tw("filter-field-group")}>
            <label className={tw("filter-field-label")}>CITY</label>
            <CustomSelect
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
            >
              {dynamicCitiesList.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </CustomSelect>
          </div>
        </div>

        {/* BUTTON ACTIONS ROW */}
        <div className={tw("filter-actions-row")}>
          <button
            type="button"
            className={tw("filter-apply-btn")}
            onClick={handleApplyFilters}
          >
            <FaSearch style={{ fontSize: "14px" }} />
            <span>Apply Filters</span>
          </button>

          <button
            type="button"
            className={tw("filter-reset-btn")}
            onClick={handleResetAll}
          >
            <span>Reset All</span>
          </button>
        </div>
      </div>

      {/* ── CLINIC RESULTS HEADER ── */}
      <div className={tw("find-clinics-view-header")}>
        <div className={tw("view-results-count")}>
          Showing <strong>{filteredClinics.length}</strong> Registered OPD Clinics
          {appliedFilters.city && appliedFilters.city !== "All Cities" ? ` in ${appliedFilters.city}` : ""}
          {appliedFilters.specialization && appliedFilters.specialization !== "All Specializations"
            ? ` for ${appliedFilters.specialization}`
            : ""}
          {totalPages > 1 && (
            <span style={{ marginLeft: "8px", fontSize: "13px", color: "#64748b", fontWeight: "600" }}>
              (Page {currentPage} of {totalPages})
            </span>
          )}
        </div>
      </div>

      {/* ── DYNAMIC CLINIC RESULTS GRID ── */}
      {loading ? (
        <div className={tw("find-clinics-loading")}>
          <div className={tw("loading-spinner")}></div>
          <p>Fetching registered clinics from database...</p>
        </div>
      ) : filteredClinics.length === 0 ? (
        <div className={tw("find-clinics-empty-state")}>
          <div className={tw("empty-state-icon")}>
            <FaHospital />
          </div>
          <h3>No Registered Clinics Found</h3>
          <p>
            {clinics.length === 0
              ? "No doctor clinics registered in database yet."
              : "No clinics match your selected location or specialization filter. Try resetting your search filters."}
          </p>
          <button type="button" className={tw("filter-apply-btn")} onClick={handleResetAll}>
            <FaUndo /> Reset All Filters
          </button>
        </div>
      ) : (
        <>
          <div className={tw("nexopd-grid-container")}>
            {currentClinics.map((clinic) => (
              <div key={clinic.id} className={tw("nexopd-clinic-card")}>
                {/* Card Top Section: Icon & Names */}
                <div className={tw("clinic-card-top")}>
                  <div className={tw("clinic-avatar-box")}>
                    <span className={tw("clinic-initial-text")}>{clinic.initial}</span>
                    <div className={tw("clinic-check-badge")} title="Verified Doctor Clinic">
                      <FaCheckCircle />
                    </div>
                  </div>

                  <div className={tw("clinic-title-meta")}>
                    <h3 className={tw("clinic-name-title")}>{clinic.name}</h3>
                    <div className={tw("clinic-spec-pill")}>{clinic.specialty}</div>
                  </div>
                </div>

                {/* Card Location & Area Line */}
                <div className={tw("clinic-location-row")}>
                  <FaMapMarkerAlt className={tw("clinic-pin-icon")} />
                  <span className={tw("clinic-location-text")}>
                    {clinic.address}
                  </span>
                </div>

                {/* Card Action: View Clinic */}
                <div className={tw("clinic-card-footer")}>
                  <button
                    type="button"
                    className={tw("view-clinic-teal-btn")}
                    onClick={() => {
                      setActiveClinic(clinic);
                      setBookingDate("");
                      setBookingTime("");
                    }}
                  >
                    <span>View Clinic</span>
                    <FaChevronRight className={tw("btn-arrow-icon")} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* ── PAGINATION CONTROLS ── */}
          {filteredClinics.length > clinicsPerPage && (
            <div className={tw("pd-pagination-bar")} style={{ marginTop: "36px" }}>
              <button
                type="button"
                className={tw("pd-page-nav-btn")}
                onClick={() => {
                  setCurrentPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 350, behavior: "smooth" });
                }}
                disabled={currentPage === 1}
              >
                <FaChevronLeft style={{ marginRight: 6 }} /> Previous
              </button>

              <span className={tw("pd-page-indicator-pill")}>
                Page {currentPage} of {totalPages}
              </span>

              <button
                type="button"
                className={tw("pd-page-nav-btn")}
                onClick={() => {
                  setCurrentPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 350, behavior: "smooth" });
                }}
                disabled={currentPage === totalPages}
              >
                Next <FaChevronRight style={{ marginLeft: 6 }} />
              </button>
            </div>
          )}
        </>
      )}

      {/* ── VIEW CLINIC DETAIL MODAL ── */}
      {activeClinic && (
        <div className={tw("patient-modal-overlay")} onClick={() => setActiveClinic(null)}>
          <div className={tw("patient-modal-card")} style={{ maxWidth: "680px" }} onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className={tw("patient-modal-header")}>
              <div className={tw("modal-header-left")}>
                <div className={tw("modal-clinic-avatar")}>
                  {activeClinic.initial}
                </div>
                <div>
                  <h3>{activeClinic.name}</h3>
                  <p>
                    <FaMedkit style={{ color: "#0284c7", marginRight: 6 }} />
                    {activeClinic.specialty}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className={tw("patient-modal-close-btn")}
                onClick={() => setActiveClinic(null)}
                aria-label="Close modal"
              >
                <FaTimes />
              </button>
            </div>

            {/* Modal Content Body */}
            <div className={tw("patient-modal-body")} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              {/* Overview Cards */}
              <div className={tw("modal-info-grid")} style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", margin: 0 }}>
                <div className={tw("modal-info-card")}>
                  <div className={tw("info-card-icon")}><FaUserMd /></div>
                  <div>
                    <span className={tw("info-card-label")}>Attending Doctor</span>
                    <strong className={tw("info-card-val")}>{activeClinic.doctorName}</strong>
                  </div>
                </div>

                <div className={tw("modal-info-card")}>
                  <div className={tw("info-card-icon")}><FaAward /></div>
                  <div>
                    <span className={tw("info-card-label")}>Experience</span>
                    <strong className={tw("info-card-val")}>{activeClinic.experience}</strong>
                  </div>
                </div>
              </div>

              {/* Location & Contact Details */}
              <div className={tw("modal-section-card")} style={{ margin: 0 }}>
                <h4 className={tw("modal-section-title")}>
                  <FaMapMarkerAlt style={{ color: "#0284c7" }} /> Location &amp; Address
                </h4>
                <p className={tw("modal-address-text")}>{activeClinic.address}</p>
                <div className={tw("modal-phone-tag")}>
                  <FaPhoneAlt /> Contact OPD: <strong>{activeClinic.mobile}</strong>
                </div>
              </div>

              {/* Quick Appointment Booking Section */}
              <div className={tw("modal-booking-section")} style={{ margin: 0 }}>
                <h4 className={tw("modal-section-title")}>
                  <FaCalendarAlt style={{ color: "#0284c7" }} /> Book In-Clinic Appointment Slot
                </h4>

                <div className={tw("modal-form-grid")} style={{ marginBottom: 0 }}>
                  <div className={tw("modal-form-field")}>
                    <label>Select Preferred Date</label>
                    <input
                      type="date"
                      min={new Date().toISOString().split("T")[0]}
                      value={bookingDate}
                      onChange={(e) => {
                        setBookingDate(e.target.value);
                        setBookingTime("");
                      }}
                    />
                  </div>

                  {bookingDate && (
                  <div className={tw("modal-form-field")}>
                    <label>Select Time Slot</label>
                    <CustomSelect
                      value={bookingTime}
                      onChange={(e) => setBookingTime(e.target.value)}
                    >
                      <option value="">
                        {loadingSlots
                          ? "-- Checking Doctor Availability... --"
                          : hasOpdSchedules && dynamicSlots.length === 0
                          ? "-- No OPD Shift Scheduled on This Day --"
                          : "-- Choose Slot --"}
                      </option>
                      {dynamicSlots.map((slot) => {
                        const isSlotBooked =
                          bookedSlots.includes(slot.value) ||
                          bookedSlots.includes(slot.label);
                        const isPast = isSlotPastForToday(bookingDate, slot.value);
                        const isShiftFull = Boolean(slot.shiftFull);
                        const isDisabled = isSlotBooked || isPast || isShiftFull;

                        let statusNote = "";
                        if (isSlotBooked) statusNote = " (Booked)";
                        else if (isShiftFull) statusNote = " (Shift Full)";
                        else if (isPast) statusNote = " (Passed)";

                        return (
                          <option
                            key={slot.value}
                            value={slot.value}
                            disabled={isDisabled}
                          >
                            {slot.label} - {slot.shiftName || `${slot.period} Slot`}{statusNote}
                          </option>
                        );
                      })}
                    </CustomSelect>
                  </div>
                  )}
                </div>
              </div>
            </div>

            <div className={tw("patient-modal-footer")}>
              <button
                type="button"
                className={tw("modal-cancel-btn")}
                onClick={() => setActiveClinic(null)}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className={tw("modal-save-btn")}
                onClick={handleBookAppointment}
                disabled={isSubmitting}
              >
                {isSubmitting ? "Confirming Slot..." : "Confirm & Book In-Clinic Visit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
