import axios from "axios";

const resolveSafeBaseUrl = () => {
    const raw = import.meta.env.VITE_API_URL || "http://localhost:3360/api";
    try {
        const parsed = new URL(raw, window.location.origin);
        const isLocal = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
        if (parsed.protocol === "https:" || (parsed.protocol === "http:" && isLocal) || parsed.origin === window.location.origin) {
            return parsed.toString().replace(/\/$/, "");
        }
    } catch {
        // Fallback to localhost dev API
    }
    return "http://localhost:3360/api";
};

const API = axios.create({
    baseURL: resolveSafeBaseUrl(),
});

// ── FRONTEND REQUEST INTERCEPTOR ──
// Automatically attaches the JWT token to every request.
// Individual pages no longer need to manually set role/userid headers.
API.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("token");
        if (token) {
            config.headers["Authorization"] = `Bearer ${token}`;
        }

        // Strip any legacy role/userid headers so CORS preflight never rejects them
        if (config.headers) {
            delete config.headers.role;
            delete config.headers.userid;
        }

        // Anti-CSRF custom headers for state-changing requests (blocks cross-site form/script CSRF)
        const methodUpper = (config.method || "GET").toUpperCase();
        if (["POST", "PUT", "PATCH", "DELETE"].includes(methodUpper)) {
            config.headers["X-Requested-With"] = "XMLHttpRequest";
            config.headers["X-CSRF-Protection"] = "1";
        }

        if (import.meta.env.MODE !== "production") {
            const time = new Date().toLocaleTimeString();
            const method = (config.method || "GET").toUpperCase();
            console.log(`🌐 [FRONTEND API REQUEST] [${time}] ${method} ${config.url}`, {
                headers: {
                    Authorization: token ? "Bearer ***" : "none",
                    "Content-Type": config.headers?.["Content-Type"],
                },
            });
        }
        return config;
    },
    (error) => {
        if (import.meta.env.MODE !== "production") {
            console.error("❌ [FRONTEND API REQUEST SETUP ERROR]:", error);
        }
        return Promise.reject(error);
    }
);

// ── FRONTEND RESPONSE & ERROR LOGGER ──
API.interceptors.response.use(
    (response) => {
        if (import.meta.env.MODE !== "production") {
            const time = new Date().toLocaleTimeString();
            const method = (response.config?.method || "GET").toUpperCase();
            console.log(`✅ [FRONTEND API SUCCESS] [${time}] ${method} ${response.config?.url} (Status: ${response.status})`);
        }
        return response;
    },
    (error) => {
        const status = error.response?.status || "NO_RESPONSE";

        // If token is expired or invalid, clear storage and safely redirect to same-origin /login
        if (status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            const target = new URL("/login", window.location.origin);
            if (target.origin === window.location.origin && window.location.pathname !== "/login") {
                window.location.href = target.pathname;
            }
        }

        if (import.meta.env.MODE !== "production") {
            const time = new Date().toLocaleTimeString();
            const method = (error.config?.method || "UNKNOWN").toUpperCase();
            const url = error.config?.url || "unknown-url";
            const serverError = error.response?.data?.error || error.response?.data?.detail || error.response?.data || error.message;
            console.error(`❌ [FRONTEND API ERROR] [${time}] ${method} ${url} (Status: ${status}):`, {
                errorMessage: error.message,
                serverErrorDetail: serverError,
            });
        }
        return Promise.reject(error);
    }
);

export default API;
