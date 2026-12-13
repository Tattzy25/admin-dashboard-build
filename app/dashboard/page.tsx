import { SettingsEditor, type SettingRecord } from "@/components/settings-editor"

export const dynamic = "force-dynamic"

const initialRangeRequest = {
  cursor: "0",
  limit: 200,
  includeMetadata: true,
  includeData: true,
  includeVectors: false,
}

export default async function Page() {
  let records: SettingRecord[] = []
  let loadError = ""

  try {
    const response = await fetch("https://settings.roasttid.com/range", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(initialRangeRequest),
      cache: "no-store",
    })

    if (!response.ok) throw new Error(`Worker returned ${response.status}`)

    const result = await response.json()
    records = result?.result?.vectors ?? []
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not reach the settings worker."
  }

  return <SettingsEditor records={records} loadError={loadError} />
}
