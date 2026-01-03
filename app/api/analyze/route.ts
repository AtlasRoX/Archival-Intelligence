import { NextRequest, NextResponse } from 'next/server';
import { analyzePathHistory, classifyDrift } from '@/lib/drift';
import { checkSensitivity } from '@/lib/rules';
import { generateIntelligence, calculateStackProfile } from '@/lib/intelligence';

export async function POST(request: NextRequest) {
    try {
        const { domain, mode } = await request.json();

        if (!domain) {
            return NextResponse.json({ error: 'Domain is required' }, { status: 400 });
        }

        // 1. Construct CDX URL based on Mode
        let cdxUrl = '';
        const baseUrl = 'https://web.archive.org/cdx/search/cdx';
        const commonParams = 'output=json&fl=original,timestamp,mimetype,statuscode,digest,redirect&limit=500';

        const SENSITIVE_EXTENSIONS = [
            'env', 'sql', 'bak', 'conf', 'config', 'log', 'ini', 'xml', 'yml', 'yaml',
            'json', 'inc', 'swp', 'sh', 'bat', 'key', 'pem', 'crt', 'db', 'sqlite',
            'php', 'asp', 'aspx', 'jsp', 'rb', 'py', 'git', 'gitignore', 'htaccess', 'htpasswd',
            'dockerfile', 'npmrc', 'yarnrc', 'DS_Store', 'project', 'settings', 'sublime_project',
            'idea', 'vscode', 'rar', 'zip', 'tar', 'gz', '7z', 'xls', 'xlsx', 'doc', 'docx'
        ]; // Expanded list to covers configs, code, auth, and archives.

        switch (mode) {
            case 'subdomain':
                // Wildcard: *.example.com/* AND example.com/*
                // matchType=domain handles both root and subdomains.
                cdxUrl = `${baseUrl}?url=${encodeURIComponent(domain)}&matchType=domain&${commonParams}`;
                break;
            case 'path':
                // Specific Path: example.com/foo/*
                // User enters "example.com/foo", we append /*
                cdxUrl = `${baseUrl}?url=${encodeURIComponent(domain)}/*&${commonParams}`;
                break;
            case 'sensitive':
                // Sensitive: *.example.com/* with filter
                const filterRegex = `.*\\.(${SENSITIVE_EXTENSIONS.join('|')})`;
                cdxUrl = `${baseUrl}?url=*.${encodeURIComponent(domain)}/*&filter=original:${filterRegex}&${commonParams}`;
                break;
            case 'domain':
            default:
                // Main Domain: example.com/*
                // Ensure we don't double wildcard if user entered *.example.com manually? 
                // We assume clean input.
                cdxUrl = `${baseUrl}?url=${encodeURIComponent(domain)}/*&${commonParams}`;
                break;
        }

        console.log(`Fetching CDX (Try 1): ${cdxUrl}`);
        let cdxRes = await fetch(cdxUrl);

        // Fallback Logic for Wildcard/Subdomain mode
        if (!cdxRes.ok && mode === 'subdomain') {
            const fallbackUrl = `${baseUrl}?url=*.${encodeURIComponent(domain)}/*&${commonParams}`;
            console.log(`Fetching CDX (Fallback): ${fallbackUrl}`);
            const fallbackRes = await fetch(fallbackUrl);
            if (fallbackRes.ok) {
                cdxRes = fallbackRes;
            }
        }

        let rows: string[][] = [];
        if (cdxRes.ok) {
            rows = await cdxRes.json();
        } else {
            console.error('CDX Fetch failed', cdxRes.status);
            // Return more specific error
            return NextResponse.json({ error: `Wayback API Error: ${cdxRes.status} (Target: ${domain})` }, { status: 502 });
        }

        // 2. Analyze History
        const pathMap = analyzePathHistory(rows);

        // 3. Construct Results
        const results = [];
        // CDX Limits
        const limit = 500; // hard limit for safety in this demo
        let count = 0;

        for (const [path, snapshots] of pathMap.entries()) {
            if (count >= limit) break;

            // Defensive: Live Check
            // HEAVY OPERATION: In production this goes to a job queue. 
            // For this demo, we check a few items or just return archival data first?
            // User asked for "Live Status Verification". 
            // We will perform HEAD request with short timeout.

            // Construct live URL
            // path now contains hostname+pathname+search (e.g. "example.com/foo")
            // So we just prepend protocol.

            // We should use the latest snapshot's original URL to prefer the protocol they used.
            const targetUrl = snapshots[snapshots.length - 1].original;

            let liveStatus: number | 'unreachable' = 'unreachable';
            try {
                const liveRes = await fetch(targetUrl, {
                    method: 'HEAD',
                    signal: AbortSignal.timeout(2000), // 2s timeout
                    headers: { 'User-Agent': 'ArchivalIntelligence/1.0 (Internal Ops)' }
                });
                liveStatus = liveRes.status;
            } catch (e) {
                liveStatus = 'unreachable';
            }

            const drift = classifyDrift(path, snapshots, liveStatus);
            const sensitivity = checkSensitivity(path);
            const intelligence = generateIntelligence(
                path,
                snapshots,
                liveStatus,
                sensitivity.level,
                drift
            );

            // Format for frontend
            const lastSnap = snapshots[snapshots.length - 1];
            const firstSnap = snapshots[0];

            results.push({
                url: lastSnap.original, // Return the FULL original URL (https://...)
                extension: (() => {
                    try {
                        const pathname = new URL(lastSnap.original).pathname;
                        const parts = pathname.split('/').pop()?.split('.') || [];
                        return parts.length > 1 ? `.${parts.pop()}` : '-';
                    } catch { return '-'; }
                })(),
                firstSeen: firstSnap.timestamp,
                lastSeen: lastSnap.timestamp,
                count: snapshots.length,
                status: liveStatus === 'unreachable' ? 'Unreachable' : (liveStatus === 200 ? 'Live Unchanged' : `Live ${liveStatus}`), // Simplified status mapping
                drift: drift,
                sensitivity: sensitivity.matches.length > 0 ? sensitivity.matches.join(', ') : 'None',
                risk: sensitivity.level,

                // New Intelligence Data
                priority: intelligence.priorityScore,
                tags: intelligence.risktags,
                semanticType: intelligence.semanticType,
                temporalDensity: intelligence.temporalDensity
            });

            count++;
        }

        // 4. Global Analysis: Stack Fingerprinting
        const stackProfile = calculateStackProfile(results);

        return NextResponse.json({
            domain,
            timestamp: new Date().toISOString(),
            results,
            stackProfile // Ground breaking feature
        });

    } catch (error) {
        console.error('Analyze error', error);
        return NextResponse.json({ error: 'Analysis failed' }, { status: 500 });
    }
}
