import { NextResponse } from 'next/server'

const workerBaseUrl = 'https://settings.roasttid.com'
const endpoints = new Set(['range', 'query-data', 'fetch', 'upsert-data', 'update', 'delete'])
const writeEndpoints = new Set(['upsert-data', 'update', 'delete'])

export async function POST(request: Request) {
  let input: { operation?: string; payload?: unknown }
  try {
    input = await request.json()
  } catch {
    return NextResponse.json({ error: 'Request must contain valid JSON.' }, { status: 400 })
  }

  const operation = input.operation
  if (!operation || !endpoints.has(operation)) {
    return NextResponse.json({ error: 'Unknown settings operation.' }, { status: 400 })
  }

  const token = process.env.UPSTASH_VECTOR_REST_TOKEN
  if (writeEndpoints.has(operation) && !token) {
    return NextResponse.json({ error: 'Write access is not configured on this server.' }, { status: 503 })
  }

  const headers = new Headers({ 'Content-Type': 'application/json' })
  if (writeEndpoints.has(operation) && token) headers.set('Authorization', `Bearer ${token}`)

  try {
    const upstream = await fetch(`${workerBaseUrl}/${operation}`, {
      method: operation === 'delete' ? 'DELETE' : 'POST',
      headers,
      body: JSON.stringify(input.payload ?? {}),
      cache: 'no-store',
    })
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: { 'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json' },
    })
  } catch {
    return NextResponse.json({ error: 'Could not reach the settings worker.' }, { status: 502 })
  }
}
