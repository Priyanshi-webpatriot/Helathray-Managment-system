import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load local .env only outside production; in production inject secrets via runtime / Secrets Manager
if (process.env.NODE_ENV !== "production") {
  dotenv.config({ path: path.resolve(__dirname, ".env") });
}

const REQUIRED_ENV_VARS = ["DATABASE_URL", "JWT_SECRET", "ENCRYPTION_KEY"];
const missingVars = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);
if (missingVars.length > 0) {
  throw new Error(
    `🚨 [FATAL CONFIG ERROR] Missing required environment variables: ${missingVars.join(", ")}`
  );
}
if (process.env.JWT_SECRET.length < 32) {
  throw new Error("🚨 [FATAL CONFIG ERROR] JWT_SECRET must be at least 32 characters long.");
}
