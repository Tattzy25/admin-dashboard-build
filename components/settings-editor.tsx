'use client'

import { useState } from 'react'
import { Bot, Check, CircleAlert, LoaderCircle, Plus, RefreshCw, Save, Send, ShieldCheck, Trash2, X } from 'lucide-react'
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
type ConciergeProposal = {
  message: string
  changes: { path: PathPart[]; value: unknown }[]
}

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

export function SettingsEditor({ records: initialRecords, loadError }: Props) {
  const [records, setRecords] = useState(initialRecords)
  const [activeId, setActiveId] = useState(initialRecords[0]?.id ?? '')
  const [drafts, setDrafts] = useState<Record<string, Record<string, unknown>>>(() => Object.fromEntries(initialRecords.map(record => [record.id, record.metadata.settings ?? {}])))
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [showGroupForm, setShowGroupForm] = useState(false)
  const [showFieldForm, setShowFieldForm] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [groupId, setGroupId] = useState('')
  const [groupCategory, setGroupCategory] = useState('interface')
  const [groupDescription, setGroupDescription] = useState('')
  const [fieldName, setFieldName] = useState('')
  const [fieldType, setFieldType] = useState<'text' | 'number' | 'boolean'>('text')
  const [creating, setCreating] = useState(false)
  const [conciergeOpen, setConciergeOpen] = useState(false)
  const [conciergeRequest, setConciergeRequest] = useState('')
  const [conciergeBusy, setConciergeBusy] = useState(false)
  const [conciergeApplying, setConciergeApplying] = useState(false)
  const [conciergeError, setConciergeError] = useState('')
  const [proposal, setProposal] = useState<ConciergeProposal | null>(null)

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

  async function createGroup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = groupName.trim()
    const id = (groupId.trim() || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const category = groupCategory.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
    if (!name || !id || !category || records.some(record => record.id === id)) {
      setError('Choose a name and a unique group ID.')
      return
    }

    setCreating(true)
    setError('')
    try {
      const record: SettingRecord = {
        id,
        data: groupDescription.trim() || `${name} settings`,
        metadata: { name, group: category, schemaVersion: 2, settings: {} },
      }
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation: 'upsert-data', payload: record }),
      })
      const responseBody = await response.text()
      if (!response.ok) throw new Error(responseBody || `Worker returned ${response.status}`)
      setRecords(current => [...current, record])
      setDrafts(current => ({ ...current, [id]: {} }))
      setActiveId(id)
      setGroupName('')
      setGroupId('')
      setGroupDescription('')
      setShowGroupForm(false)
      setSaved(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create this group.')
    } finally {
      setCreating(false)
    }
  }

  function addField(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeRecord || !activeSettings) return
    const name = fieldName.trim()
    if (!name || Object.prototype.hasOwnProperty.call(activeSettings, name)) {
      setError('Enter a setting name that is not already in this group.')
      return
    }
    const value: unknown = fieldType === 'boolean' ? false : fieldType === 'number' ? 0 : ''
    updateSetting([name], value)
    setFieldName('')
    setShowFieldForm(false)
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

  async function askConcierge(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeRecord || !activeSettings || !conciergeRequest.trim()) return
    setConciergeBusy(true)
    setConciergeError('')
    setProposal(null)
    try {
      const response = await fetch('/api/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request: conciergeRequest, settings: activeSettings }),
      })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || `Concierge returned ${response.status}`)
      setProposal(body as ConciergeProposal)
    } catch (cause) {
      setConciergeError(cause instanceof Error ? cause.message : 'Could not create a proposal.')
    } finally {
      setConciergeBusy(false)
    }
  }

  function makeProposedSettings() {
    if (!activeSettings || !proposal) return undefined
    return proposal.changes.reduce<unknown>(
      (settings, change) => updateAtPath(settings, change.path, change.value),
      activeSettings,
    ) as Record<string, unknown>
  }

  function addProposalToDraft() {
    const proposedSettings = makeProposedSettings()
    if (!activeRecord || !proposedSettings) return
    setDrafts(current => ({ ...current, [activeRecord.id]: proposedSettings }))
    setSaved(false)
    setError('')
    setProposal(null)
    setConciergeOpen(false)
  }

  async function approveProposal() {
    if (!activeRecord || !activeSettings || !proposal) return
    const proposedSettings = makeProposedSettings()
    if (!proposedSettings) return
    const patch = diffValues(activeRecord.metadata.settings, proposedSettings)
    if (!isObject(patch) || !Object.keys(patch).length) {
      setProposal(null)
      setConciergeOpen(false)
      return
    }

    setConciergeApplying(true)
    setConciergeError('')
    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation: 'update',
          payload: { id: activeRecord.id, metadataUpdateMode: 'PATCH', metadata: { settings: patch } },
        }),
      })
      const responseBody = await response.text()
      if (!response.ok) throw new Error(responseBody || `Worker returned ${response.status}`)
      activeRecord.metadata.settings = proposedSettings
      setRecords(current => current.map(record => record.id === activeRecord.id ? { ...record, metadata: { ...record.metadata, settings: proposedSettings } } : record))
      setDrafts(current => ({ ...current, [activeRecord.id]: proposedSettings }))
      setSaved(true)
      setProposal(null)
      setConciergeOpen(false)
    } catch (cause) {
      setConciergeError(cause instanceof Error ? cause.message : 'Could not apply the approved changes.')
    } finally {
      setConciergeApplying(false)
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
            <div className="heading-actions">
              <button className="concierge-trigger" type="button" onClick={() => { setConciergeOpen(true); setProposal(null); setConciergeError('') }}>
                <Bot size={16} /> Ask the concierge
              </button>
              <button className="quiet-button create-group-trigger" type="button" onClick={() => setShowGroupForm(value => !value)}>
                {showGroupForm ? <X size={15} /> : <Plus size={15} />}{showGroupForm ? 'Close' : 'Add settings group'}
              </button>
            </div>
          </div>

          {showGroupForm && (
            <form className="builder-panel" onSubmit={createGroup}>
              <div className="builder-panel-heading"><div><strong>Create a settings group</strong><p>It will appear in the menu as soon as it is saved.</p></div><button className="icon-close" type="button" aria-label="Close create settings group" onClick={() => setShowGroupForm(false)}><X size={16} /></button></div>
              <div className="builder-form-grid">
                <label>Group name<input required value={groupName} onChange={event => setGroupName(event.target.value)} placeholder="Notifications" /></label>
                <label>Menu section<input required value={groupCategory} onChange={event => setGroupCategory(event.target.value)} placeholder="Interface" /></label>
                <label>Unique ID<input value={groupId} onChange={event => setGroupId(event.target.value)} placeholder={groupName ? groupName.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'notifications'} /></label>
                <label>Description<input value={groupDescription} onChange={event => setGroupDescription(event.target.value)} placeholder="Notification behavior and copy" /></label>
              </div>
              {error && <p className="builder-error" role="alert">{error}</p>}
              <button className="save-button" type="submit" disabled={creating}>{creating ? <LoaderCircle className="save-spinner" size={16} /> : <Plus size={16} />}{creating ? 'Creating…' : 'Create group'}</button>
            </form>
          )}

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
                <div className="card-topline"><div><strong>Settings</strong><p>Changes are applied to this group only.</p></div><div className="card-topline-actions"><span className="field-count">{Object.keys(activeSettings).length} fields</span><button type="button" className="quiet-button" onClick={() => setShowFieldForm(value => !value)}><Plus size={14} /> Add setting</button></div></div>
                {showFieldForm && (
                  <form className="field-builder" onSubmit={addField}>
                    <label>Setting name<input required value={fieldName} onChange={event => setFieldName(event.target.value)} placeholder="showAnnouncement" /></label>
                    <label>Value type<select value={fieldType} onChange={event => setFieldType(event.target.value as 'text' | 'number' | 'boolean')}><option value="text">Text</option><option value="number">Number</option><option value="boolean">On / off</option></select></label>
                    <button className="save-button" type="submit"><Plus size={15} /> Add to group</button>
                  </form>
                )}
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
        {conciergeOpen && (
          <div className="concierge-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setConciergeOpen(false) }}>
            <section className="concierge-dialog" role="dialog" aria-modal="true" aria-labelledby="concierge-title">
              <div className="concierge-header">
                <div className="concierge-heading-icon"><Bot size={19} /></div>
                <div><p className="concierge-kicker">ROASTTID ASSISTANT</p><h2 id="concierge-title">What should I change?</h2></div>
                <button className="icon-close" type="button" aria-label="Close concierge" onClick={() => setConciergeOpen(false)}><X size={16} /></button>
              </div>
              <p className="concierge-context">I can suggest edits to <strong>{activeRecord?.metadata.name ?? 'the selected settings group'}</strong>. Nothing is saved until you approve it.</p>
              <form className="concierge-form" onSubmit={askConcierge}>
                <label htmlFor="concierge-request">Describe what you want in plain language</label>
                <textarea id="concierge-request" value={conciergeRequest} onChange={event => setConciergeRequest(event.target.value)} maxLength={2000} rows={4} placeholder="For example: make the battle message friendlier and shorten the rotation time." required />
                <div className="concierge-form-footer"><span>{conciergeRequest.length}/2000</span><button className="save-button" type="submit" disabled={conciergeBusy || !activeSettings}>{conciergeBusy ? <LoaderCircle className="save-spinner" size={15} /> : <Send size={15} />}{conciergeBusy ? 'Thinking…' : 'Draft changes'}</button></div>
              </form>
              {conciergeError && <div className="concierge-error" role="alert"><CircleAlert size={15} />{conciergeError}</div>}
              {proposal && (
                <section className="proposal-panel" aria-live="polite">
                  <div className="proposal-title"><ShieldCheck size={17} /><strong>Review before applying</strong></div>
                  <p>{proposal.message}</p>
                  {proposal.changes.length ? (
                    <div className="proposal-changes">
                      {proposal.changes.map((change, index) => (
                        <div className="proposal-change" key={`${change.path.map(String).join('.')}-${index}`}>
                          <span>{change.path.map(String).join(' › ')}</span>
                          <code>{JSON.stringify(change.value)}</code>
                        </div>
                      ))}
                    </div>
                  ) : <p className="proposal-empty">No setting edits were suggested. Try a more specific request.</p>}
                  {proposal.changes.length > 0 && <div className="proposal-actions"><button type="button" className="quiet-button" onClick={addProposalToDraft}>Keep as draft</button><button type="button" className="save-button" disabled={conciergeApplying} onClick={approveProposal}>{conciergeApplying ? <LoaderCircle className="save-spinner" size={15} /> : <Check size={15} />}{conciergeApplying ? 'Applying…' : 'Approve & apply'}</button></div>}
                </section>
              )}
              <div className="concierge-note">AI suggestions are limited to settings in this group. Review every value before applying.</div>
            </section>
          </div>
        )}
      </SidebarInset>
    </SidebarProvider>
  )
}
