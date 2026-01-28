import { NextResponse } from 'next/server'

// Health check endpoint
export async function GET(request) {
  const { pathname } = new URL(request.url)
  
  if (pathname === '/api/health') {
    return NextResponse.json({ status: 'ok', timestamp: new Date().toISOString() })
  }
  
  return NextResponse.json({ message: 'SignFlow API', version: '1.0.0' })
}

export async function POST(request) {
  const { pathname } = new URL(request.url)
  
  return NextResponse.json({ message: 'Endpoint not implemented' }, { status: 404 })
}
