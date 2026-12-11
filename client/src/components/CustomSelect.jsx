import { tw } from "../utils/cssUtilities.js";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaCheck, FaChevronDown } from "react-icons/fa";

/**
 * Modern Clinical Blue Custom Dropdown Component.
 * Drop-in replacement for <select> supporting <option> children or an options array,
 * and firing onChange({ target: { value } }) for seamless compatibility.
 */
export default function CustomSelect({
  value,
  onChange,
  children,
  options,
  placeholder = "-- Select --",
  disabled = false,
  className = "",
  style = {},
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 180, openUp: false });
  const wrapRef = useRef(null);
  const menuRef = useRef(null);

  const parsedOptions = useMemo(() => {
    if (Array.isArray(options)) return options;
    return React.Children.toArray(children)
      .filter((child) => React.isValidElement(child) && child.type === "option")
      .map((child) => ({
        value: child.props.value !== undefined ? String(child.props.value) : String(child.props.children || ""),
        label: React.Children.toArray(child.props.children).join(""),
        disabled: Boolean(child.props.disabled),
      }));
  }, [options, children]);

  const strValue = value !== undefined && value !== null ? String(value) : "";
  const selectedOption = parsedOptions.find((o) => String(o.value) === strValue);
  const displayLabel = selectedOption ? selectedOption.label : placeholder;
  const isPlaceholder = !selectedOption || strValue === "";

  useEffect(() => {
    const handleOutside = (e) => {
      const inWrap = wrapRef.current && wrapRef.current.contains(e.target);
      const inMenu = menuRef.current && menuRef.current.contains(e.target);
      if (!inWrap && !inMenu) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useLayoutEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      if (!wrapRef.current) return;
      const rect = wrapRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const openUp = spaceBelow < 260 && spaceAbove > spaceBelow;
      const viewportPad = 12;
      const maxAllowed = window.innerWidth - viewportPad * 2;
      const measureCanvas = document.createElement("canvas");
      const measureContext = measureCanvas.getContext("2d");
      if (measureContext) measureContext.font = "500 13px system-ui, sans-serif";
      const widestOption = parsedOptions.reduce(
        (width, option) => Math.max(width, measureContext?.measureText(String(option.label || "")).width || 0),
        0
      );
      const desired = Math.max(180, widestOption + 64);
      const width = Math.min(desired, 420, maxAllowed);
      let left = rect.left;
      if (left + width > window.innerWidth - viewportPad) {
        left = window.innerWidth - viewportPad - width;
      }
      if (left < viewportPad) left = viewportPad;
      setMenuPos({
        left,
        top: rect.bottom + 6,
        bottom: window.innerHeight - rect.top + 6,
        width,
        minWidth: Math.min(180, maxAllowed),
        openUp,
      });
    };

    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, parsedOptions]);

  const handleSelect = (opt) => {
    if (opt.disabled) return;
    setOpen(false);
    if (onChange) {
      onChange({ target: { value: opt.value } });
    }
  };

  return (
    <div
      ref={wrapRef}
      className={tw(`cs-select-wrap ${className}`)}
      style={{ position: "relative", width: "100%", minWidth: 0, maxWidth: "100%", ...style }}
    >
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        style={{
          width: "100%",
          minWidth: 0,
          maxWidth: "100%",
          minHeight: "42px",
          padding: "9px 14px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "10px",
          overflow: "hidden",
          background: disabled ? "#f1f5f9" : "#ffffff",
          border: `1.5px solid ${open ? "#0284c7" : "#cbd5e1"}`,
          borderRadius: "12px",
          boxShadow: open ? "0 0 0 3px rgba(2, 132, 199, 0.16)" : "0 1px 2px rgba(15, 23, 42, 0.04)",
          color: isPlaceholder ? "#64748b" : "#0f172a",
          fontSize: "13.5px",
          fontWeight: isPlaceholder ? 500 : 600,
          cursor: disabled ? "not-allowed" : "pointer",
          textAlign: "left",
          transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
          opacity: disabled ? 0.65 : 1,
        }}
      >
        <span
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            flex: 1,
            minWidth: 0,
          }}
        >
          {displayLabel}
        </span>
        <FaChevronDown
          style={{
            fontSize: "11px",
            color: "#0284c7",
            flexShrink: 0,
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s ease",
          }}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: "fixed",
              top: menuPos.openUp ? "auto" : `${menuPos.top}px`,
              bottom: menuPos.openUp ? `${menuPos.bottom}px` : "auto",
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
              minWidth: `${menuPos.minWidth}px`,
              maxWidth: "calc(100vw - 16px)",
              maxHeight: "280px",
              overflowY: "auto",
              overflowX: "hidden",
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "14px",
              boxShadow: "0 18px 40px rgba(15, 23, 42, 0.15)",
              padding: "6px",
              zIndex: 9999,
              display: "flex",
              flexDirection: "column",
              gap: "2px",
            }}
          >
          {parsedOptions.length === 0 ? (
            <div style={{ padding: "10px 12px", fontSize: "13px", color: "#64748b", textAlign: "center" }}>
              No options available
            </div>
          ) : (
            parsedOptions.map((opt, idx) => {
              const isSelected = String(opt.value) === strValue && strValue !== "";
              return (
                <button
                  key={`${opt.value}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onClick={() => handleSelect(opt)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    padding: "9px 12px",
                    borderRadius: "10px",
                    border: "none",
                    background: isSelected ? "#f0f9ff" : "transparent",
                    color: opt.disabled ? "#94a3b8" : isSelected ? "#0284c7" : "#0f172a",
                    fontSize: "13px",
                    fontWeight: isSelected ? 700 : 500,
                    cursor: opt.disabled ? "not-allowed" : "pointer",
                    textAlign: "left",
                    textDecoration: opt.disabled ? "line-through" : "none",
                    transition: "background 0.15s ease, color 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    if (!opt.disabled && !isSelected) {
                      e.currentTarget.style.background = "#f8fafc";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.background = "transparent";
                    }
                  }}
                >
                  <span
                    style={{
                      flex: 1,
                      minWidth: 0,
                      whiteSpace: "normal",
                      lineHeight: 1.35,
                      textAlign: "left",
                    }}
                  >
                    {opt.label}
                  </span>
                  {isSelected && <FaCheck style={{ fontSize: "11px", color: "#0284c7", flexShrink: 0 }} />}
                </button>
              );
            })
          )}
          </div>,
          document.body
        )}
    </div>
  );
}

