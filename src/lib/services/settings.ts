import { db } from "../db";

export const SETTING_DEFAULTS = {
  requireOrgVerification: true as boolean,
  maxActiveApplicationsPerStudent: 50 as number,
  maintenanceBanner: "" as string,
};
export type SettingKey = keyof typeof SETTING_DEFAULTS;

export async function getSetting<K extends SettingKey>(key: K): Promise<(typeof SETTING_DEFAULTS)[K]> {
  const row = await db.systemSetting.findUnique({ where: { key: key as string } });
  return (row?.value as (typeof SETTING_DEFAULTS)[K]) ?? SETTING_DEFAULTS[key];
}

export async function getAllSettings() {
  const rows = await db.systemSetting.findMany();
  const out = { ...SETTING_DEFAULTS } as Record<string, unknown>;
  for (const r of rows) out[r.key] = r.value;
  return out as typeof SETTING_DEFAULTS;
}
