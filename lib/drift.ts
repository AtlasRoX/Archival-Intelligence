export type DriftType = 'None' | 'Added' | 'Removed' | 'Mutated' | 'Reintroduced';

export interface Snapshot {
    timestamp: string;
    digest: string; // SHA1 digest
    status: string;
    original: string;
    redirectUrl?: string;
}

// Logic to compare two sets of snapshots or analyze timeline of a single path
// For this tool, we analyze the *latest* state vs *historical* presence for each path.

export function classifyDrift(
    path: string,
    snapshots: Snapshot[],
    liveStatus: number | 'unreachable'
): DriftType {

    if (snapshots.length === 0) return 'None';

    const lastSnap = snapshots[snapshots.length - 1];
    const isLive = liveStatus !== 'unreachable' && liveStatus >= 200 && liveStatus < 400;

    // SCENARIO 1: Removed
    // Existed historically, but now 404 or unreachable
    if (!isLive) {
        return 'Removed';
    }

    // Default drift check
    return 'None';
}

// More advanced drift analysis on the SET of paths:

export function analyzePathHistory(cdxRows: string[][]): Map<string, any> {
    const paths = new Map<string, Snapshot[]>();

    // Header: ["original","timestamp","mimetype","statuscode","digest", "redirect"]
    const startIndex = cdxRows[0][0] === 'original' ? 1 : 0;

    for (let i = startIndex; i < cdxRows.length; i++) {
        const [original, timestamp, mimetype, statuscode, digest, redirect] = cdxRows[i];
        try {
            // Clean path?
            // original is full URL.
            const urlObj = new URL(original);
            // We want the full URL for the key, but maybe without protocol to group http/https?
            // Let's use hostname + pathname + search
            const path = urlObj.hostname + urlObj.pathname + urlObj.search;

            if (!paths.has(path)) {
                paths.set(path, []);
            }
            paths.get(path)?.push({ timestamp, digest, status: statuscode, original, redirectUrl: redirect });
        } catch (e) {
            // Ignore invalid URLs
        }
    }

    return paths;
}
