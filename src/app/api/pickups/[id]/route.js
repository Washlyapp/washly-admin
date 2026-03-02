import { NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL;
const BACKEND_API_KEY = process.env.BACKEND_API_KEY;

export async function PATCH(request, { params }) {
  try {
    const body = await request.json();

    const res = await fetch(`${BACKEND_URL}/api/pickups/${params.id}`, {
      method: 'PATCH',
      headers: {
        'x-api-key': BACKEND_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });

    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json(
        { error: `Backend error ${res.status}: ${text}` },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: 'Cannot reach the Express backend. Is it running?' },
      { status: 503 }
    );
  }
}
