import { NextResponse } from 'next/server'

type JsonObject = Record<string, unknown>
type ProposedChange = { path: (string | number)[]; value: unknown }

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readPath(root: unknown, path: (string | number)[]) {
  let value = root
  for (const part of path) {
    if (Array.isArray(value) && typeof part === 'number' && Number.isInteger(part)) value = value[part]
    else if (isObject(value) && typeof part === 'string') value = value[part]
    else return { exists: false, value: undefined }
  }
  return { exists: true, value }
}

function sameShape(before: unknown, after: unknown): boolean {
  if (Array.isArray(before)) return Array.isArray(after)
  if (isObject(before)) return isObject(after)
  if (before === null) return after === null
  return typeof before === typeof after
}

export async function POST(request: Request) {
  let input: { request?: unknown; settings?: unknown }
  try {
    input = await request.json()
  } catch {
    return NextResponse.json({ error: 'Request must contain valid JSON.' }, { status: 400 })
  }

  if (typeof input.request !== 'string' || input.request.trim().length < 3 || input.request.length > 2000) {
    return NextResponse.json({ error: 'Describe the change in 3–2,000 characters.' }, { status: 400 })
  }
  if (!isObject(input.settings) || JSON.stringify(input.settings).length > 24000) {
    return NextResponse.json({ error: 'The selected settings group is not valid.' }, { status: 400 })
  }

  const apiKey = process.env.CONCIERGE_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'The AI concierge is not configured yet.' }, { status: 503 })

  const endpoint = process.env.CONCIERGE_API_URL ?? 'https://api.cloudflare.com/client/v4/accounts/115868cccd088ee294b2c810c578f12d/ai/v1/chat/completions'
  const model = process.env.CONCIERGE_MODEL ?? '@cf/google/gemma-4-26b-a4b-it'
  let endpointUrl: URL
  try {
    endpointUrl = new URL(endpoint)
    if (!['https:', 'http:'].includes(endpointUrl.protocol)) throw new Error('Invalid protocol')
  } catch {
    return NextResponse.json({ error: 'The configured AI endpoint is not a valid HTTP URL.' }, { status: 500 })
  }

  const headers = new Headers({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  })
  const gatewayId = process.env.CLOUDFLARE_AI_GATEWAY_ID ?? 'roasttid-way'
  if (gatewayId) headers.set('cf-aig-gateway-id', gatewayId)

  try {
    const upstream = await fetch(endpointUrl, {
      method: 'POST',
      headers,
      cache: 'no-store',
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'You are the settings concierge for Roasttid. Propose edits only; never claim changes were saved. Return only a JSON object with {"message":"short explanation","changes":[{"path":["setting", "nestedKey"],"value":newValue}]}. Use paths to existing settings only, preserve each value type, make the smallest useful change, and return an empty changes array if the request is unclear or unrelated. Do not invent keys. Keep changes limited to 20 entries.',
          },
          {
            role: 'user',
            content: JSON.stringify({ request: input.request.trim(), currentSettings: input.settings }),
          },
        ],
      }),
    })

    if (!upstream.ok) {
      const detail = await upstream.text()
      return NextResponse.json({ error: `AI provider returned ${upstream.status}: ${detail.slice(0, 500)}` }, { status: 502 })
    }

    const result = await upstream.json()
    const completion = Array.isArray(result?.choices) ? result : result?.result
    const content = completion?.choices?.[0]?.message?.content
    const contentText = typeof content === 'string'
      ? content
      : Array.isArray(content)
        ? content.map((part: { text?: unknown }) => typeof part?.text === 'string' ? part.text : '').join('')
        : ''
    if (!contentText) return NextResponse.json({ error: 'The AI response did not include a proposal.' }, { status: 502 })

    let proposal: { message?: unknown; changes?: unknown }
    try {
      proposal = JSON.parse(contentText)
    } catch {
      return NextResponse.json({ error: 'The AI response was not valid JSON. Try rephrasing the request.' }, { status: 502 })
    }

    if (!Array.isArray(proposal.changes) || proposal.changes.length > 20) {
      return NextResponse.json({ error: 'The AI response contained an invalid change list.' }, { status: 502 })
    }

    const changes: ProposedChange[] = []
    for (const change of proposal.changes) {
      if (!isObject(change) || !Array.isArray(change.path) || change.path.length === 0 || change.path.length > 8) {
        return NextResponse.json({ error: 'The AI response contained an invalid setting path.' }, { status: 502 })
      }
      const path = change.path as (string | number)[]
      if (path.some(part => (typeof part !== 'string' && typeof part !== 'number') || String(part).length > 100)) {
        return NextResponse.json({ error: 'The AI response contained an invalid setting path.' }, { status: 502 })
      }
      const current = readPath(input.settings, path)
      if (!current.exists || !sameShape(current.value, change.value)) {
        return NextResponse.json({ error: 'The AI proposed a setting that does not match the current group. Try again.' }, { status: 502 })
      }
      changes.push({ path, value: change.value })
    }

    return NextResponse.json({
      message: typeof proposal.message === 'string' ? proposal.message.slice(0, 500) : 'Review the proposed settings changes below.',
      changes,
    })
  } catch {
    return NextResponse.json({ error: 'Could not reach the configured AI endpoint.' }, { status: 502 })
  }
}
