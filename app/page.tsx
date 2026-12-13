'use client'

import { useMemo, useState } from 'react'
import { Activity, ArrowDownToLine, ArrowUpRight, Braces, Check, ChevronDown, CircleAlert, Command, Copy, Database, FileSearch, Layers3, LoaderCircle, Play, Plus, Search, Settings2, Trash2, WandSparkles } from 'lucide-react'

type Operation = 'range' | 'query-data' | 'fetch' | 'upsert-data' | 'update' | 'delete'
type RequestDefinition = { title: string; method: string; description: string; body: object; write?: boolean }

const requests: Record<Operation, RequestDefinition> = {
  range: { title: 'List all settings', method: 'POST', description: 'Read a page of settings groups from the worker.', body: { cursor: '0', limit: 200, includeMetadata: true, includeData: true, includeVectors: false } },
  'query-data': { title: 'Search settings', method: 'POST', description: 'Search setting data by meaning or keyword.', body: { data: 'category colors', topK: 5, includeMetadata: true, includeData: true, includeVectors: false } },
  fetch: { title: 'Fetch specific settings', method: 'POST', description: 'Retrieve settings by their IDs.', body: { ids: ['category-colors', 'battle-links'], includeMetadata: true, includeData: true, includeVectors: false } },
  'upsert-data': { title: 'Create a settings group', method: 'POST', description: 'Create or replace a group. Requires a write-capable token.', write: true, body: { id: 'notifications', data: 'Notification messages and display settings', metadata: { name: 'Notifications', group: 'interface', schemaVersion: 2, settings: { enabled: true, durationSeconds: 5 } } } },
  update: { title: 'Update settings', method: 'POST', description: 'Patch a group without replacing unrelated metadata.', write: true, body: { id: 'category-colors', metadataUpdateMode: 'PATCH', metadata: { settings: { categories: { Comedy: { start: '#FF5500' } } } } } },
  delete: { title: 'Delete a settings group', method: 'DELETE', description: 'Delete groups by ID. Requires a write-capable token.', write: true, body: { ids: ['notifications'] } },
}

const navigation: { label: string; icon: typeof Database; operation: Operation }[] = [
  { label: 'Browse settings', icon: Layers3, operation: 'range' },
  { label: 'Search', icon: Search, operation: 'query-data' },
  { label: 'Fetch by ID', icon: FileSearch, operation: 'fetch' },
  { label: 'Create group', icon: Plus, operation: 'upsert-data' },
  { label: 'Update settings', icon: Settings2, operation: 'update' },
  { label: 'Delete group', icon: Trash2, operation: 'delete' },
]

export default function Page() {
  const [operation, setOperation] = useState<Operation>('range')
  const [body, setBody] = useState(JSON.stringify(requests.range.body, null, 2))
  const [response, setResponse] = useState('Run a request to inspect the worker response.')
  const [status, setStatus] = useState<number | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const definition = requests[operation]
  const requestPreview = useMemo(() => `${definition.method} https://settings.roasttid.com/${operation}`, [definition.method, operation])

  function selectOperation(next: Operation) {
    setOperation(next)
    setBody(JSON.stringify(requests[next].body, null, 2))
    setError('')
  }

  async function sendRequest() {
    setPending(true)
    setError('')
    try {
      const parsed = JSON.parse(body)
      const result = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operation, payload: parsed }) })
      const text = await result.text()
      setStatus(result.status)
      try { setResponse(JSON.stringify(JSON.parse(text), null, 2)) } catch { setResponse(text || '(empty response)') }
      if (!result.ok) setError(`Worker returned ${result.status}`)
    } catch (cause) {
      setError(cause instanceof SyntaxError ? 'Request body must be valid JSON.' : cause instanceof Error ? cause.message : 'Request failed.')
    } finally { setPending(false) }
  }

  async function copyResponse() {
    await navigator.clipboard.writeText(response)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <a className="brand" href="#top" aria-label="Roasttid Settings home"><span className="brand-mark"><WandSparkles size={18} /></span><span>roasttid<span className="brand-sub">CONTROL ROOM</span></span></a>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="nav-list" aria-label="Settings operations">
          {navigation.map(({ label, icon: Icon, operation: item }) => <button key={item} className={`nav-item ${operation === item ? 'active' : ''}`} onClick={() => selectOperation(item)}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{operation === item && <span className="active-dot" />}</button>)}
        </nav>
        <div className="sidebar-bottom"><span className="online-dot" /> Worker connection <span className="connected">CONFIGURED</span></div>
      </aside>

      <section className="main-area" id="top">
        <header className="topbar"><div className="crumb">ROASTTID <span>/</span> SETTINGS</div><div className="topbar-right"><span className="env-chip"><span className="online-dot" /> PRODUCTION WORKER</span><button className="avatar" aria-label="Operator profile">R</button></div></header>
        <div className="content-wrap">
          <div className="page-heading"><div><div className="eyebrow"><Activity size={14} /> SYSTEM CONFIGURATION</div><h1>Settings <span>console</span></h1><p className="lede">Manage the settings service with direct worker requests.</p></div><div className="heading-status"><span className="pulse" /> SERVICE OPERATIONAL</div></div>

          <div className="summary-strip"><div className="summary-item"><span className="summary-icon"><Database size={17} /></span><div><span className="summary-label">UPSTREAM</span><span className="summary-value">settings.roasttid.com</span></div></div><div className="summary-item"><span className="summary-icon"><Braces size={17} /></span><div><span className="summary-label">PROTOCOL</span><span className="summary-value">JSON over HTTP</span></div></div><div className="summary-item"><span className="summary-icon"><Command size={17} /></span><div><span className="summary-label">SELECTED ACTION</span><span className="summary-value">{operation}</span></div></div></div>

          <div className="workspace-grid">
            <section className="request-panel">
              <div className="panel-heading"><div><div className="panel-kicker">REQUEST BUILDER</div><h2>{definition.title}</h2><p>{definition.description}</p></div><span className="method-pill">{definition.method}</span></div>
              <div className="endpoint-line"><span className="endpoint-label">TARGET</span><code>{requestPreview}</code><ArrowUpRight size={15} /></div>
              <div className="editor-head"><label htmlFor="request-body">REQUEST BODY <span>JSON</span></label><button className="reset-button" onClick={() => setBody(JSON.stringify(definition.body, null, 2))}>Reset body</button></div>
              <textarea id="request-body" className="json-editor" spellCheck={false} value={body} onChange={event => setBody(event.target.value)} aria-label="Request JSON body" />
              {definition.write && <div className="write-note"><CircleAlert size={15} /><span>Write requests use <code>UPSTASH_VECTOR_REST_TOKEN</code> from the server environment.</span></div>}
              <button className="send-button" onClick={sendRequest} disabled={pending}>{pending ? <LoaderCircle className="spin" size={17} /> : <Play size={15} fill="currentColor" />} {pending ? 'Sending request' : 'Send request'}<span className="send-shortcut">↵</span></button>
              {error && <p className="error-message" role="alert">{error}</p>}
            </section>

            <section className="response-panel">
              <div className="response-header"><div><div className="panel-kicker">WORKER OUTPUT</div><h2>Response</h2></div><button className="icon-button" onClick={copyResponse} aria-label="Copy response"><Copy size={16} />{copied && <span>Copied</span>}</button></div>
              <div className="response-meta"><span className={`status-tag ${status && status < 400 ? 'success' : status ? 'failure' : ''}`}>{status ? `HTTP ${status}` : 'WAITING'}</span><span>APPLICATION/JSON</span><button onClick={() => setResponse('Run a request to inspect the worker response.')} aria-label="Clear response">CLEAR</button></div>
              <pre className="response-output"><code>{response}</code></pre>
              <div className="response-foot"><span><ArrowDownToLine size={14} /> RAW UPSTREAM RESPONSE</span><span>NO TRANSFORM</span></div>
            </section>
          </div>
          <footer className="footnote"><span>DIRECT WORKER ACCESS</span><span>Requests are forwarded to the selected endpoint with the provided JSON body.</span><ChevronDown size={14} /></footer>
        </div>
      </section>
    </main>
  )
}
