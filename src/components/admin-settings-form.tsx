"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createRecord,
  getCurrentAuth,
  updateRecord,
} from "@/lib/pocketbase/client";
import type { AdminSettingState } from "@/lib/admin-settings";
import type { AppSetting, Json, RawPocketBaseRecord } from "@/types/database";
import { toast } from "@/components/feedback";
import { describeError } from "@/lib/errors";

type Props = {
  settings: AdminSettingState[];
  folders: string[];
};

function stringValue(value: Json | undefined, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function booleanValue(value: Json | undefined, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

export default function AdminSettingsForm({ settings, folders }: Props) {
  const router = useRouter();
  const [items, setItems] = useState(settings);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  async function saveSetting(setting: AdminSettingState, value: Json) {
    setSavingKey(setting.key);

    try {
      const auth = getCurrentAuth();
      const payload = {
        key: setting.key,
        value,
        description: setting.description,
        ...(auth?.user.id ? { updated_by: auth.user.id } : {}),
        updated_at: new Date().toISOString(),
        ...(!setting.id ? { created_at: new Date().toISOString() } : {}),
      };

      const record = setting.id
        ? await updateRecord<RawPocketBaseRecord & AppSetting>("app_settings", setting.id, payload)
        : await createRecord<RawPocketBaseRecord & AppSetting>("app_settings", payload);

      setItems((current) =>
        current.map((item) =>
          item.key === setting.key ? { ...item, id: record.id, value } : item
        )
      );

      await createRecord("activity_logs", {
        action: "setting.updated",
        target_collection: "app_settings",
        record_id: record.id,
        record_label: setting.label,
        detail: `${setting.label} changed to ${String(value)}`,
        ...(auth?.user.id ? { actor: auth.user.id } : {}),
        setting_id: record.id,
        created_at: new Date().toISOString(),
      });

      router.refresh();
      toast.success(`${setting.label} saved`);
    } catch (error) {
      toast.error(`Couldn't save ${setting.label.toLowerCase()}`, { description: describeError(error) });
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="max-w-3xl">
      <p className="mb-4 text-sm text-fg-2">Defaults for new articles. Changes save straight away.</p>

      <div className="panel divide-line overflow-hidden">
        {items.map((setting) => {
          const id = `setting-${setting.key}`;
          const saving = savingKey === setting.key;

          return (
            <div
              key={setting.key}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8"
            >
              <div className="min-w-0">
                <label htmlFor={id} className="text-[0.9375rem] font-medium text-fg">
                  {setting.label}
                </label>
                <p className="mt-0.5 text-[13px] leading-relaxed text-fg-3">{setting.description}</p>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:w-56">
                {setting.kind === "boolean" ? (
                  <select
                    id={id}
                    value={booleanValue(setting.value, true) ? "true" : "false"}
                    disabled={saving}
                    onChange={(event) => saveSetting(setting, event.target.value === "true")}
                    className="field field-sm"
                  >
                    <option value="true">On</option>
                    <option value="false">Off</option>
                  </select>
                ) : setting.kind === "folder" ? (
                  <select
                    id={id}
                    value={stringValue(setting.value, "General")}
                    disabled={saving}
                    onChange={(event) => saveSetting(setting, event.target.value)}
                    className="field field-sm"
                  >
                    {Array.from(new Set(["General", ...folders])).map((folder) => (
                      <option key={folder} value={folder}>
                        {folder}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    id={id}
                    value={stringValue(setting.value)}
                    disabled={saving}
                    onChange={(event) => saveSetting(setting, event.target.value)}
                    className="field field-sm"
                  >
                    {setting.options?.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
