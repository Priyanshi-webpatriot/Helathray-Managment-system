import { useEffect, useRef, useState } from "react";
import { FaChevronDown } from "react-icons/fa";

const CountryFlag = ({ id }) => {
  const style = {
    width: "20px",
    height: "14px",
    borderRadius: "2px",
    flexShrink: 0,
    boxShadow: "0 0 0 1px rgba(15, 23, 42, 0.12)",
    display: "block",
  };

  if (id === "IN") {
    return (
      <svg viewBox="0 0 24 16" style={style}>
        <rect width="24" height="5.33" fill="#FF9933" />
        <rect y="5.33" width="24" height="5.34" fill="#FFFFFF" />
        <rect y="10.67" width="24" height="5.33" fill="#138808" />
        <circle cx="12" cy="8" r="2" fill="none" stroke="#000080" strokeWidth="0.9" />
      </svg>
    );
  }
  if (id === "US") {
    return (
      <svg viewBox="0 0 24 16" style={style}>
        <rect width="24" height="16" fill="#FFFFFF" />
        <rect y="0" width="24" height="2.3" fill="#B22234" />
        <rect y="4.6" width="24" height="2.3" fill="#B22234" />
        <rect y="9.2" width="24" height="2.3" fill="#B22234" />
        <rect y="13.7" width="24" height="2.3" fill="#B22234" />
        <rect width="10.5" height="9.2" fill="#3C3B6E" />
      </svg>
    );
  }
  if (id === "UK") {
    return (
      <svg viewBox="0 0 24 16" style={style}>
        <rect width="24" height="16" fill="#012169" />
        <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="2.8" />
        <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.4" />
        <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="4.2" />
        <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="2.4" />
      </svg>
    );
  }
  if (id === "AE") {
    return (
      <svg viewBox="0 0 24 16" style={style}>
        <rect x="6" width="18" height="5.33" fill="#00732F" />
        <rect x="6" y="5.33" width="18" height="5.34" fill="#FFFFFF" />
        <rect x="6" y="10.67" width="18" height="5.33" fill="#000000" />
        <rect width="6.5" height="16" fill="#FF0000" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 16" style={style}>
      <rect width="24" height="16" fill="#003399" />
      <circle cx="12" cy="8" r="4.6" fill="none" stroke="#FFCC00" strokeWidth="1.4" strokeDasharray="1.2 1.8" />
    </svg>
  );
};

export const PHONE_COUNTRIES = [
  { id: "IN", name: "India", code: "+91", minDigits: 10, maxDigits: 10, placeholder: "9876543210" },
  { id: "US", name: "US", code: "+1", minDigits: 10, maxDigits: 10, placeholder: "2025550123" },
  { id: "UK", name: "UK", code: "+44", minDigits: 10, maxDigits: 11, placeholder: "7123456789" },
  { id: "AE", name: "Dubai (UAE)", code: "+971", minDigits: 9, maxDigits: 9, placeholder: "501234567" },
  { id: "EU", name: "Europe", code: "+49", minDigits: 8, maxDigits: 12, placeholder: "15123456789" },
];

export const parsePhoneValue = (rawValue) => {
  const str = String(rawValue || "").trim();
  if (!str || str === "N/A") {
    return { country: PHONE_COUNTRIES[0], localNumber: "" };
  }
  const compact = str.replace(/[\s\-()]/g, "");
  const sorted = [...PHONE_COUNTRIES].sort((a, b) => b.code.length - a.code.length);
  for (const c of sorted) {
    if (compact.startsWith(c.code)) {
      return { country: c, localNumber: compact.slice(c.code.length).replace(/\D/g, "") };
    }
  }
  return { country: PHONE_COUNTRIES[0], localNumber: compact.replace(/\D/g, "") };
};

export const validatePhoneByCountry = (rawValue) => {
  const str = String(rawValue || "").trim();
  if (!str || str === "N/A") return null;

  const compact = str.replace(/[\s\-()]/g, "");
  if (/^\d{10}$/.test(compact)) return null;

  const { country, localNumber } = parsePhoneValue(compact);
  if (!localNumber) return null;

  if (localNumber.length < country.minDigits || localNumber.length > country.maxDigits) {
    const rangeLabel =
      country.minDigits === country.maxDigits
        ? `${country.minDigits} digits`
        : `${country.minDigits}–${country.maxDigits} digits`;
    return `${country.name} (${country.code}) phone number must be ${rangeLabel}.`;
  }
  return null;
};

export default function PhoneInput({
  value,
  onChange,
  required = false,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [selectedCountryId, setSelectedCountryId] = useState(() => parsePhoneValue(value).country.id);
  const wrapRef = useRef(null);

  const parsed = parsePhoneValue(value);
  const country =
    (value && String(value).trim().startsWith("+")
      ? parsed.country
      : PHONE_COUNTRIES.find((c) => c.id === selectedCountryId)) || PHONE_COUNTRIES[0];
  const localNumber = parsed.localNumber;

  useEffect(() => {
    if (value && String(value).trim().startsWith("+")) {
      setSelectedCountryId(parsePhoneValue(value).country.id);
    }
  }, [value]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleSelectCountry = (nextCountry) => {
    setSelectedCountryId(nextCountry.id);
    const trimmedDigits = localNumber.slice(0, nextCountry.maxDigits);
    onChange(trimmedDigits ? `${nextCountry.code}${trimmedDigits}` : "");
    setOpen(false);
  };

  const handleNumberChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, country.maxDigits);
    onChange(digitsOnly ? `${country.code}${digitsOnly}` : "");
  };

  return (
    <div ref={wrapRef} style={{ position: "relative", width: "100%" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          width: "100%",
          height: "42px",
          background: focused ? "#ffffff" : "#f8fafc",
          border: `1.5px solid ${focused || open ? "#0284c7" : "#cbd5e1"}`,
          borderRadius: "12px",
          boxShadow: focused || open ? "0 0 0 3px rgba(2, 132, 199, 0.14)" : "none",
          transition: "all 0.2s ease",
          overflow: "hidden",
        }}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((p) => !p)}
          aria-label="Select country code"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            height: "100%",
            padding: "0 10px",
            background: "#f1f5f9",
            border: "none",
            borderRight: "1px solid #cbd5e1",
            color: "#0f172a",
            fontSize: "13px",
            fontWeight: 700,
            cursor: disabled ? "not-allowed" : "pointer",
            flexShrink: 0,
          }}
        >
          <CountryFlag id={country.id} />
          <span>{country.code}</span>
          <FaChevronDown style={{ fontSize: "10px", color: "#64748b" }} />
        </button>

        <input
          type="tel"
          inputMode="numeric"
          required={required}
          disabled={disabled}
          placeholder={country.placeholder}
          value={localNumber}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={handleNumberChange}
          style={{
            flex: 1,
            minWidth: 0,
            height: "100%",
            border: "none",
            outline: "none",
            boxShadow: "none",
            background: "transparent",
            padding: "0 12px",
            fontSize: "14px",
            fontWeight: 500,
            color: "#0f172a",
          }}
        />
      </div>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            minWidth: "215px",
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "12px",
            boxShadow: "0 14px 32px rgba(15, 23, 42, 0.14)",
            padding: "6px",
            zIndex: 1200,
            display: "flex",
            flexDirection: "column",
            gap: "2px",
          }}
        >
          {PHONE_COUNTRIES.map((c) => {
            const active = c.id === country.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectCountry(c)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  width: "100%",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: "none",
                  background: active ? "#f0f9ff" : "transparent",
                  color: active ? "#0284c7" : "#0f172a",
                  fontSize: "13px",
                  fontWeight: active ? 700 : 600,
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                  <CountryFlag id={c.id} />
                  <span>{c.name}</span>
                </span>
                <span style={{ color: "#64748b", fontSize: "12px", fontWeight: 700 }}>{c.code}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
