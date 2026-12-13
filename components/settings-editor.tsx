'use client'

import { useState } from 'react'
import { Check, CircleAlert, LoaderCircle, Plus, RefreshCw, Save, Trash2 } from 'lucide-react'
import { AppSidebar } from '@/components/app-sidebar'
import { SiteHeader } from '@/components/site-header'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'

export type SettingRecord = {
  id: string
  metadata: {
    name?: string
    group?: string
    schemaVersion?: number
    settings: Record<string, unknown>
  }
  data?: string
}

type PathPart = string | number

type Props = {
  records: SettingRecord[]
  loadError?: string
}

const groupNames: Record<string, string> = {
  checkout: 'Checkout',
  theme: 'Brand & theme',
  generation: 'Generation',
  battle: 'Battle',
  player: 'Player',
  interface: 'Interface',
}

function humanize(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, first => first.toUpperCase())
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function valueAtPath(root: unknown, path: PathPart[]) {
  return path.reduce<unknown>((value, part) => {
    if (Array.isArray(value)) return value[Number(part)]
    if (isObject(value)) return value[String(part)]
    return undefined
  }, root)
}

function updateAtPath(root: unknown, path: PathPart[], nextValue: unknown): unknown {
  if (path.length === 0) return nextValue
  const [part, ...rest] = path
  if (Array.isArray(root)) {
    const output = [...root]
    const index = Number(part)
    output[index] = updateAtPath(output[index], rest, nextValue)
    return output
  }
  const output = isObject(root) ? { ...root } : {}
  const key = String(part)
  output[key] = updateAtPath(output[key], rest, nextValue)
  return output
}

function diffValues(before: unknown, after: unknown): unknown {
  if (JSON.stringify(before) === JSON.stringify(after)) return undefined
  if (isObject(before) && isObject(after)) {
    const changed: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(after)) {
      const difference = diffValues(before[key], value)
      if (difference !== undefined) changed[key] = difference
    }
    return changed
  }
  return after
}

function isColorField(key: string, value: string) {
  return /color|accent|ink|start|end|wash|edge|shadow|background/i.test(key) || /^#[\da-f]{6,8}$/i.test(value)
}

function helpText(key: string) {
  const copy: Record<string, string> = {
    rotationSeconds: 'How long one full record rotation takes.',
    messageIntervalSeconds: 'Seconds each message stays on screen.',
    showUploadedImage: 'Show the uploaded image on the record.',
    showVisualizer: 'Show animated audio bars during generation.',
    showElapsedTime: 'Show elapsed generation time.',
    replyUrl: 'Where the reply action sends people.',
    presetMessage: 'The message visitors see before editing.',
    messages: 'One message per row. The order here is the display order.',
  }
  return copy[key]
}

function SettingField({
  name,
  value,
  path,
  onChange,
  onRemove,
}: {
  name: string
  value: unknown
  path: PathPart[]
  onChange: (path: PathPart[], value: unknown) => void
  onRemove?: () => void
}) {
  const id = `setting-${path.map(String).join('-')}`
  const hint = helpText(name)

  if (isObject(value)) {
    return (
      <fieldset className="nested-settings">
        <legend>{humanize(name)}</legend>
        <div className="nested-fields">
          {Object.entries(value).map(([key, child]) => (
            <SettingField key={`${id}-${key}`} name={key} value={child} path={[...path, key]} onChange={onChange} />
          ))}
        </div>
      </fieldset>
    )
  }

  if (Array.isArray(value)) {
    return (
      <section className="setting-field array-field">
        <div className="field-heading">
          <div>
            <label>{humanize(name)}</label>
            {hint && <p className="field-help">{hint}</p>}
          </div>
          <button className="quiet-button add-row" type="button" onClick={() => onChange(path, [...value, ''])}><Plus size={15} /> Add item</button>
        </div>
        <div className="array-items">
          {value.map((item, index) => (
            <div className="array-item" key={`${id}-${index}`}>
              {typeof item === 'string' && (item.length > 72 || item.includes('\n')) ? (
                <textarea id={`${id}-${index}`} value={item} rows={3} onChange={event => onChange([...path, index], event.target.value)} />
              ) : (
                <input id={`${id}-${index}`} value={String(item ?? '')} onChange={event => onChange([...path, index], event.target.value)} />
              )}
              <button className="remove-button" type="button" aria-label={`Remove ${humanize(name)} item ${index + 1}`} onClick={() => onChange(path, value.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      </section>
    )
  }

  return (
    <div className={`setting-field ${typeof value === 'boolean' ? 'toggle-field' : ''}`}>
      <div className="field-copy">
        <label htmlFor={id}>{humanize(name)}</label>
        {hint && <p className="field-help">{hint}</p>}
      </div>
      {typeof value === 'boolean' ? (
        <input id={id} className="toggle-control" type="checkbox" role="switch" checked={value} onChange={event => onChange(path, event.target.checked)} />
      ) : typeof value === 'number' ? (
        <input id={id} className="text-control number-control" type="number" step="any" value={value} onChange={event => onChange(path, event.target.value === '' ? '' : Number(event.target.value))} />
      ) : typeof value === 'string' ? (
        <div className="string-control-wrap">
          {isColorField(name, value) && /^#[\da-f]{6}$/i.test(value) && <input className="color-control" type="color" aria-label={`${humanize(name)} color picker`} value={value} onChange={event => onChange(path, event.target.value)} />}
          {value.length > 88 || value.includes('\n') ? (
            <textarea id={id} className="text-control text-area-control" value={value} rows={3} onChange={event => onChange(path, event.target.value)} />
          ) : (
            <input id={id} className="text-control" type={isColorField(name, value) ? 'text' : 'text'} value={value} onChange={event => onChange(path, event.target.value)} />
          )}
        </div>
      ) : (
        <span className="unsupported-value">This value cannot be edited here.</span>
      )}
    </div>
  )
}

export function SettingsEditor({ records, loadError }: Props) {
  const [activeId, setActiveId] = useState(records[0]?.id ?? '')
  const [drafts, setDrafts] = useState<Record<string, Record<string, unknown>>>(() => Object.fromEntries(records.map(record => [record.id, record.metadata.settings ?? {}])))
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const activeRecord = records.find(record => record.id === activeId)
  const activeSettings = activeRecord ? drafts[activeRecord.id] ?? activeRecord.metadata.settings : undefined
  const changes = activeRecord && activeSettings ? diffValues(activeRecord.metadata.settings, activeSettings) : undefined
  const hasChanges = isObject(changes) && Object.keys(changes).length > 0

  function updateSetting(path: PathPart[], value: unknown) {
    if (!activeRecord || !activeSettings) return
    setDrafts(current => ({ ...current, [activeRecord.id]: updateAtPath(activeSettings, path, value) as Record<string, unknown> }))
    setSaved(false)
    setError('')
  }

  async function saveSettings() {
    if (!activeRecord || !isObject(changes) || !Object.keys(changes).length) return
    setSaving(true)
    setSaved(false)
    setError('')
    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation: 'update',
          payload: {
            id: activeRecord.id,
            metadataUpdateMode: 'PATCH',
            metadata: { settings: changes },
          },
        }),
      })
      const responseBody = await response.text()
      if (!response.ok) throw new Error(responseBody || `Worker returned ${response.status}`)
      activeRecord.metadata.settings = activeSettings ?? {}
      setSaved(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save these settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <SidebarProvider
      style={
        {
          '--sidebar-width': 'calc(var(--spacing) * 72)',
          '--header-height': 'calc(var(--spacing) * 14)',
        } as React.CSSProperties
      }
    >
      <AppSidebar
        records={records}
        activeId={activeId}
        search={search}
        onSearchChange={setSearch}
        onSelect={id => {
          setActiveId(id)
          setSaved(false)
          setError('')
        }}
      />
      <SidebarInset>
        <SiteHeader title={activeRecord?.metadata.name ?? 'Settings'} />
        <div className="settings-content" id="settings-main">
          <div className="settings-page-heading">
            <div className="heading-eyebrow">CONFIGURATION</div>
            <h1>Make it yours.</h1>
            <p>Adjust the words, colors, and behavior people see across Roasttid.</p>
          </div>

          {loadError ? (
            <div className="load-error" role="alert"><CircleAlert size={18} /><div><strong>Couldn&apos;t load settings</strong><p>{loadError}</p><button type="button" className="quiet-button" onClick={() => window.location.reload()}><RefreshCw size={14} /> Try again</button></div></div>
          ) : !activeRecord || !activeSettings ? (
            <div className="empty-settings"><strong>No settings found</strong><p>There are no editable groups available from the worker.</p><button type="button" className="quiet-button" onClick={() => window.location.reload()}><RefreshCw size={14} /> Refresh settings</button></div>
          ) : (
            <>
              <div className="group-heading">
                <div><div className="group-context">{groupNames[activeRecord.metadata.group ?? ''] ?? humanize(activeRecord.metadata.group ?? 'settings')}</div><h2>{activeRecord.metadata.name ?? humanize(activeRecord.id)}</h2><p>{activeRecord.data ?? 'Edit the settings below.'}</p></div>
                <span className="group-id">{activeRecord.id}</span>
              </div>
              <section className="settings-card" aria-label={`${activeRecord.metadata.name ?? activeRecord.id} settings`}>
                <div className="card-topline"><div><strong>Settings</strong><p>Changes are applied to this group only.</p></div><span className="field-count">{Object.keys(activeSettings).length} fields</span></div>
                <div className="settings-fields">
                  {Object.entries(activeSettings).map(([key, value]) => <SettingField key={`${activeRecord.id}-${key}`} name={key} value={value} path={[key]} onChange={updateSetting} />)}
                </div>
                {error && <div className="save-error" role="alert"><CircleAlert size={15} />{error}</div>}
                <div className="settings-actions">
                  <div className="save-feedback" aria-live="polite">{saved ? <><Check size={15} /> Saved to Roasttid</> : hasChanges ? 'Unsaved changes' : 'All changes saved'}</div>
                  <button className="save-button" type="button" disabled={!hasChanges || saving} onClick={saveSettings}>{saving ? <LoaderCircle className="save-spinner" size={16} /> : <Save className="size-4" />}{saving ? 'Saving…' : 'Save changes'}</button>
                </div>
              </section>
              <div className="patch-note"><span>PATCH</span><p>Only changed fields are sent. Other settings in this group stay untouched.</p></div>
            </>
          )}
          <footer className="settings-footer"><span>SETTINGS SERVICE</span><span>Changes go directly to the Roasttid worker.</span></footer>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
