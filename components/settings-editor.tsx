'use client'

import { useState } from 'react'
import { Bot, Check, CircleAlert, LoaderCircle, MessageCircle, Plus, RefreshCw, Save, Send, ShieldCheck, Trash2, X } from 'lucide-react'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupText, InputGroupTextarea } from '@/components/ui/input-group'
import { Marker, MarkerContent, MarkerIcon } from '@/components/ui/marker'
import { Message, MessageAvatar, MessageContent } from '@/components/ui/message'
import { MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport } from '@/components/ui/message-scroller'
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

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  proposal?: ConciergeProposal
  status?: 'drafted' | 'applied'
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
  const [conciergeInput, setConciergeInput] = useState('')
  const [chatThreads, setChatThreads] = useState<Record<string, ChatMessage[]>>({})
  const [conciergeBusy, setConciergeBusy] = useState(false)
  const [conciergeApplying, setConciergeApplying] = useState(false)
  const [conciergeError, setConciergeError] = useState('')

  const activeRecord = records.find(record => record.id === activeId)
  const activeSettings = activeRecord ? drafts[activeRecord.id] ?? activeRecord.metadata.settings : undefined
  const chatMessages = activeId ? chatThreads[activeId] ?? [] : []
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
    if (!activeRecord || !activeSettings || !conciergeInput.trim()) return

    const groupId = activeRecord.id
    const requestText = conciergeInput.trim()
    const previousMessages = chatThreads[groupId] ?? []
    const history = previousMessages.slice(-10).map(message => ({
      role: message.role,
      content: `${message.content}${message.proposal ? `\nProposed settings: ${JSON.stringify(message.proposal.changes)}` : ''}${message.status ? `\nUser action: ${message.status}` : ''}`.slice(0, 8000),
    }))
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: requestText }
    setChatThreads(current => ({ ...current, [groupId]: [...(current[groupId] ?? []), userMessage] }))
    setConciergeInput('')
    setConciergeBusy(true)
    setConciergeError('')

    try {
      const response = await fetch('/api/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request: requestText, settings: activeSettings, history }),
      })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || `Concierge returned ${response.status}`)
      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: typeof body.message === 'string' ? body.message : 'Here is what I suggest.',
        proposal: body as ConciergeProposal,
      }
      setChatThreads(current => ({ ...current, [groupId]: [...(current[groupId] ?? []), assistantMessage] }))
    } catch (cause) {
      setConciergeError(cause instanceof Error ? cause.message : 'Could not create a response.')
    } finally {
      setConciergeBusy(false)
    }
  }

  function makeProposedSettings(proposal: ConciergeProposal, settings: Record<string, unknown>) {
    return proposal.changes.reduce<unknown>(
      (current, change) => updateAtPath(current, change.path, change.value),
      settings,
    ) as Record<string, unknown>
  }

  function addProposalToDraft(groupId: string, messageId: string, proposal: ConciergeProposal) {
    const record = records.find(item => item.id === groupId)
    if (!record) return
    const currentSettings = drafts[groupId] ?? record.metadata.settings
    const proposedSettings = makeProposedSettings(proposal, currentSettings)
    setDrafts(current => ({ ...current, [groupId]: proposedSettings }))
    setSaved(false)
    setError('')
    setChatThreads(current => ({
      ...current,
      [groupId]: (current[groupId] ?? []).map(message => message.id === messageId ? { ...message, status: 'drafted' } : message),
    }))
  }

  async function approveProposal(groupId: string, messageId: string, proposal: ConciergeProposal) {
    const record = records.find(item => item.id === groupId)
    if (!record) return
    const savedSettings = makeProposedSettings(proposal, record.metadata.settings)
    const currentDraft = drafts[groupId] ?? record.metadata.settings
    const nextDraft = makeProposedSettings(proposal, currentDraft)
    const patch = diffValues(record.metadata.settings, savedSettings)
    if (!isObject(patch) || !Object.keys(patch).length) {
      setChatThreads(current => ({
        ...current,
        [groupId]: (current[groupId] ?? []).map(message => message.id === messageId ? { ...message, status: 'applied' } : message),
      }))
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
          payload: { id: record.id, metadataUpdateMode: 'PATCH', metadata: { settings: patch } },
        }),
      })
      const responseBody = await response.text()
      if (!response.ok) throw new Error(responseBody || `Worker returned ${response.status}`)
      setRecords(current => current.map(item => item.id === groupId ? { ...item, metadata: { ...item.metadata, settings: savedSettings } } : item))
      setDrafts(current => ({ ...current, [groupId]: nextDraft }))
      setSaved(false)
      setChatThreads(current => ({
        ...current,
        [groupId]: (current[groupId] ?? []).map(message => message.id === messageId ? { ...message, status: 'applied' } : message),
      }))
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
        <div className="concierge-widget">
          {conciergeOpen && (
            <section className="concierge-panel" id="concierge-panel" aria-label="Roasttid concierge chat">
              <header className="concierge-header">
                <div className="concierge-heading-icon"><Bot size={19} /></div>
                <div className="concierge-title-copy"><p className="concierge-kicker">ROASTTID CONCIERGE</p><h2>Chat with your settings</h2><span>Currently editing {activeRecord?.metadata.name ?? 'settings'}</span></div>
                <button className="concierge-header-action" type="button" aria-label="Start a new conversation" title="Start a new conversation" disabled={!activeId || conciergeBusy} onClick={() => { if (activeId) setChatThreads(current => ({ ...current, [activeId]: [] })); setConciergeError('') }}><RefreshCw size={15} /></button>
                <button className="concierge-header-action" type="button" aria-label="Close concierge chat" title="Close chat" onClick={() => setConciergeOpen(false)}><X size={17} /></button>
              </header>
              <MessageScrollerProvider autoScroll defaultScrollPosition="last-anchor">
                <MessageScroller className="concierge-thread">
                  <MessageScrollerViewport className="concierge-viewport">
                    <MessageScrollerContent className="concierge-thread-content" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions text">
                      {chatMessages.length === 0 ? (
                        <MessageScrollerItem messageId="concierge-welcome" className="concierge-message-item">
                          <Message>
                            <MessageAvatar className="concierge-avatar"><Bot size={15} /></MessageAvatar>
                            <MessageContent>
                              <Bubble variant="muted">
                                <BubbleContent>Hi, I can help tune {activeRecord?.metadata.name ?? 'your settings'}. Tell me what you want to change, or ask a question first.</BubbleContent>
                              </Bubble>
                            </MessageContent>
                          </Message>
                        </MessageScrollerItem>
                      ) : chatMessages.map(message => (
                        <MessageScrollerItem key={message.id} messageId={message.id} scrollAnchor={message.role === 'user'} className="concierge-message-item">
                          <div className={`concierge-message concierge-message-${message.role}`}>
                            <Message align={message.role === 'user' ? 'end' : 'start'} className="concierge-message-row">
                              <MessageContent className="concierge-message-content">
                                <Bubble align={message.role === 'user' ? 'end' : 'start'} variant={message.role === 'user' ? 'default' : 'muted'}>
                                  <BubbleContent>{message.content}</BubbleContent>
                                </Bubble>
                              </MessageContent>
                            </Message>
                            {message.proposal && message.proposal.changes.length > 0 && (
                              <section className="proposal-panel" aria-label="Suggested setting changes">
                                <div className="proposal-title"><ShieldCheck size={16} /><strong>Suggested changes</strong></div>
                                <div className="proposal-changes">
                                  {message.proposal.changes.map((change, index) => (
                                    <div className="proposal-change" key={`${change.path.map(String).join('.')}-${index}`}>
                                      <span>{change.path.map(String).join(' › ')}</span>
                                      <code>{JSON.stringify(change.value)}</code>
                                    </div>
                                  ))}
                                </div>
                                {message.status ? (
                                  <p className="proposal-status" role="status">{message.status === 'applied' ? 'Applied to Roasttid.' : 'Added to unsaved changes. Save the settings when you are ready.'}</p>
                                ) : (
                                  <div className="proposal-actions">
                                    <button type="button" className="quiet-button" onClick={() => addProposalToDraft(activeRecord?.id ?? '', message.id, message.proposal!)}>Add to draft</button>
                                    <button type="button" className="save-button" disabled={conciergeApplying} onClick={() => activeRecord && approveProposal(activeRecord.id, message.id, message.proposal!)}>{conciergeApplying ? <LoaderCircle className="save-spinner" size={15} /> : <Check size={15} />}{conciergeApplying ? 'Applying…' : 'Apply change'}</button>
                                  </div>
                                )}
                              </section>
                            )}
                          </div>
                        </MessageScrollerItem>
                      ))}
                      {conciergeBusy && (
                        <MessageScrollerItem messageId="concierge-thinking" className="concierge-message-item">
                          <Marker role="status" className="concierge-thinking">
                            <MarkerIcon><LoaderCircle className="save-spinner" size={14} /></MarkerIcon>
                            <MarkerContent>Concierge is thinking…</MarkerContent>
                          </Marker>
                        </MessageScrollerItem>
                      )}
                    </MessageScrollerContent>
                  </MessageScrollerViewport>
                  <MessageScrollerButton />
                </MessageScroller>
              </MessageScrollerProvider>
              {conciergeError && <div className="concierge-error" role="alert"><CircleAlert size={15} />{conciergeError}</div>}
              <form className="concierge-compose" onSubmit={askConcierge}>
                <label className="sr-only" htmlFor="concierge-message">Message the concierge</label>
                <InputGroup className="concierge-input-group">
                  <InputGroupTextarea id="concierge-message" className="concierge-input" value={conciergeInput} onChange={event => setConciergeInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { if (event.nativeEvent.isComposing || event.keyCode === 229) return; event.preventDefault(); event.currentTarget.form?.requestSubmit() } }} maxLength={2000} rows={2} placeholder="Ask for a change or a clarification…" disabled={!activeSettings || conciergeBusy} required />
                  <InputGroupAddon align="block-end" className="concierge-compose-footer">
                    <InputGroupText className="concierge-compose-hint">Shift + Enter for a new line</InputGroupText>
                    <InputGroupButton className="concierge-send" type="submit" variant="default" size="icon-sm" aria-label="Send message" title="Send message" disabled={!activeSettings || conciergeBusy || conciergeInput.trim().length < 3}>
                      {conciergeBusy ? <LoaderCircle className="save-spinner" data-icon="inline-end" /> : <Send data-icon="inline-end" />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </form>
              <p className="concierge-note">Review suggested changes before they reach Roasttid.</p>
            </section>
          )}
          <button className="concierge-launcher" type="button" aria-label={conciergeOpen ? 'Close concierge chat' : 'Open concierge chat'} aria-expanded={conciergeOpen} aria-controls="concierge-panel" title={conciergeOpen ? 'Close concierge' : 'Chat with the concierge'} onClick={() => setConciergeOpen(value => !value)}>
            {conciergeOpen ? <X size={22} /> : <MessageCircle size={23} />}
          </button>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
