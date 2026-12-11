const isProd = process.env.NODE_ENV === "production";

function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

export const env = {
  isProd,
  appUrl: () => required("APP_URL", "http://localhost:3000").replace(/\/$/, ""),
  appSecret: () => {
    const s = required("APP_SECRET");
    if (isProd && (s.length < 32 || s.startsWith("dev-only"))) {
      throw new Error("APP_SECRET must be a long random value in production");
    }
    return s;
  },
  emailProvider: () => (process.env.EMAIL_PROVIDER ?? (isProd ? "resend" : "log")) as "log" | "resend",
  emailFrom: () => process.env.EMAIL_FROM ?? "Still Need <no-reply@localhost>",
  resendKey: () => required("RESEND_API_KEY"),
  storageDriver: () => (process.env.STORAGE_DRIVER ?? (isProd ? "s3" : "local")) as "local" | "s3",
  storageDir: () => process.env.STORAGE_DIR ?? "./storage",
  cronSecret: () => process.env.CRON_SECRET,
  /** The dev inbox is on only when email is written to the log instead of sent. */
  devInboxEnabled: () => (process.env.EMAIL_PROVIDER ?? (isProd ? "resend" : "log")) === "log" && !isProd,
};
