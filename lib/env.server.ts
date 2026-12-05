import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

export const serverEnv = {
  get supabaseServiceRoleKey() {
    return required("SUPABASE_SERVICE_ROLE_KEY");
  },
  get sessionSecret() {
    return required("SESSION_SECRET");
  },
  get ownerPassword() {
    return required("OWNER_PASSWORD");
  },
  get whatsappProvider() {
    return process.env.WHATSAPP_PROVIDER === "meta_cloud_api" ? "meta_cloud_api" : "manual";
  },
  get metaWaToken() {
    return process.env.META_WA_TOKEN ?? "";
  },
  get metaWaPhoneNumberId() {
    return process.env.META_WA_PHONE_NUMBER_ID ?? "";
  },
};
