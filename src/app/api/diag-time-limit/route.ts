// TEMPORARY, never to be merged. Measures how long Netlify lets one request
// run on this site: it waits the requested number of seconds, then answers.
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  if (url.searchParams.get('k') !== 'b8f895bd5758e8d29e611a62') {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }
  const seconds = Math.min(Math.max(Number(url.searchParams.get('s')) || 0, 0), 75);
  await new Promise(resolve => setTimeout(resolve, seconds * 1000));
  return NextResponse.json({ waited: seconds });
}
