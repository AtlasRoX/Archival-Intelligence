import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const url = searchParams.get('url');

    if (!url) {
        return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 });
    }

    // Construct Wayback CDX URL
    // Fetching CDX for the target URL
    // Limit to last 5000 snapshots to prevent massive payloads for now
    // Collapse: digest to filter duplicates if needed, but we want history.
    // We'll stick to raw list for now.
    const cdxUrl = `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(url)}/*&output=json&fl=original,timestamp,mimetype,statuscode,digest,id&limit=5000`;

    try {
        const res = await fetch(cdxUrl);

        if (!res.ok) {
            return NextResponse.json({ error: 'Wayback API error' }, { status: res.status });
        }

        const data = await res.json();

        // Data is array of arrays. First row is header.
        // [["original","timestamp","mimetype","statuscode","digest", "id"], ...]

        return NextResponse.json(data, {
            headers: {
                'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
            }
        });

    } catch (error) {
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
