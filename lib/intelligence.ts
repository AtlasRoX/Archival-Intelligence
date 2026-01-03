import { Snapshot } from './drift';

// ...
export interface IntelligenceMetrics {
    semanticType: 'human' | 'machine' | 'mixed';
    isDeeplyNested: boolean;
    isArchiveOnly: boolean;
    isCompressionArtifact: boolean;
    volatilityScore: number; // 0-1
    priorityScore: number; // 0-100
    risktags: string[];
    redirectHistory: {
        hasExternal: boolean;
        volatility: number;
        chainCount: number;
    };
    temporalDensity: Record<string, number>; // Year -> Count
}

export type StackProfile = {
    primaryLanguage: string;
    frameworks: string[];
    server: string;
    detectedExtensions: Record<string, number>;
};

// ...

export function calculateTemporalDensity(snapshots: Snapshot[]): Record<string, number> {
    const density: Record<string, number> = {};
    for (const snap of snapshots) {
        const year = snap.timestamp.substring(0, 4);
        density[year] = (density[year] || 0) + 1;
    }
    return density;
}

export function calculateStackProfile(results: { url: string, extension: string }[]): StackProfile {
    // 1. Extension frequency
    const extCounts: Record<string, number> = {};
    results.forEach(r => {
        const ext = r.extension.replace('.', '').toLowerCase();
        if (ext && ext !== '-' && ext.length < 6) {
            extCounts[ext] = (extCounts[ext] || 0) + 1;
        }
    });

    const sortedExts = Object.entries(extCounts).sort((a, b) => b[1] - a[1]);
    const topExt = sortedExts.length > 0 ? sortedExts[0][0] : 'unknown';

    // 2. Inference
    let language = 'static';
    const frameworks: string[] = [];

    // Language Heuristics
    if (['php'].includes(topExt)) language = 'PHP';
    if (['asp', 'aspx', 'ashx'].includes(topExt)) language = 'ASP.NET';
    if (['jsp', 'do', 'action'].includes(topExt)) language = 'Java';
    if (['py', 'pyc'].includes(topExt)) language = 'Python';
    if (['rb'].includes(topExt)) language = 'Ruby';
    if (['cfm'].includes(topExt)) language = 'ColdFusion';
    if (['js', 'jsx', 'ts', 'tsx'].includes(topExt)) {
        // High JS count might mean CSR/SPA
        language = 'JavaScript';
    }

    // Framework/CMS Heuristics (Simple)
    results.forEach(r => {
        if (r.url.includes('wp-content')) { if (!frameworks.includes('WordPress')) frameworks.push('WordPress'); }
        if (r.url.includes('drupal')) { if (!frameworks.includes('Drupal')) frameworks.push('Drupal'); }
        if (r.url.includes('_next')) { if (!frameworks.includes('Next.js')) frameworks.push('Next.js'); language = 'JavaScript/Node'; }
        if (r.url.includes('laravel')) { if (!frameworks.includes('Laravel')) frameworks.push('Laravel'); language = 'PHP'; }
    });

    return {
        primaryLanguage: language,
        frameworks,
        server: 'Unknown (Passive)', // We can't really know server from URL patterns easily without headers
        detectedExtensions: extCounts
    };
}


// Helper to extract domain
function getDomain(urlStr: string): string {
    try {
        if (!urlStr.startsWith('http')) return '';
        return new URL(urlStr).hostname;
    } catch { return ''; }
}

export function analyzeRedirects(snapshots: Snapshot[], originalPath: string): { hasExternal: boolean, volatility: number, chainCount: number } {
    let redirectCount = 0;
    let distinctTargets = new Set<string>();
    let hasExternal = false;

    // Base domain of the artifact itself
    // We assume the originalPath is 'example.com/foo' so domain is the first part
    // But better to use the snapshots' original URL
    const baseDomain = snapshots.length > 0 ? getDomain(snapshots[0].original) : '';

    for (const snap of snapshots) {
        if (snap.status.startsWith('3')) {
            redirectCount++;
            if (snap.redirectUrl) {
                distinctTargets.add(snap.redirectUrl);
                const targetDomain = getDomain(snap.redirectUrl);
                // If specific target domain is different from base domain (and not empty)
                if (targetDomain && baseDomain && !targetDomain.endsWith(baseDomain) && !baseDomain.endsWith(targetDomain)) {
                    hasExternal = true;
                }
            }
        }
    }

    const volatility = redirectCount > 0 ? (distinctTargets.size / redirectCount) : 0;

    return {
        hasExternal,
        volatility,
        chainCount: redirectCount
    };
}

// ... existing helpers ...

export function classifyFilename(filename: string): 'human' | 'machine' | 'mixed' {
    if (!filename) return 'human';
    const name = filename.split('.')[0];
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(name)) return 'machine';
    if (/^[0-9a-f]{32,}$/i.test(name)) return 'machine';
    if (/^\d+$/.test(name)) return 'machine';
    if (/^\d{10,14}$/.test(name)) return 'machine';
    return 'human';
}

export function analyzeDepth(path: string): boolean {
    const parts = path.split('/').filter(p => p.length > 0);
    return parts.length > 4;
}

export function isCompressionArtifact(extension: string): boolean {
    return ['zip', 'tar', 'gz', '7z', 'rar', 'bak', 'sql'].includes(extension.replace('.', ''));
}

export function calculateVolatility(snapshots: Snapshot[]): number {
    if (snapshots.length < 2) return 0;
    let changes = 0;
    for (let i = 1; i < snapshots.length; i++) {
        if (snapshots[i].status !== snapshots[i - 1].status || snapshots[i].digest !== snapshots[i - 1].digest) {
            changes++;
        }
    }
    return Math.min(changes / snapshots.length, 1);
}

export function calculatePriority(
    metrics: {
        semType: string,
        isDeep: boolean,
        isComp: boolean,
        volatility: number,
        riskLevel: string,
        drift: string,
        redirects: { hasExternal: boolean, volatility: number, chainCount: number }
    }
): number {
    let score = 0;

    // Base risk
    if (metrics.riskLevel === 'Critical') score += 40;
    if (metrics.riskLevel === 'High') score += 30;
    if (metrics.riskLevel === 'Medium') score += 15;

    // Artifact type
    if (metrics.isComp) score += 20;

    // Semantics
    if (metrics.semType === 'human') score += 10;

    // Drift
    if (metrics.drift === 'Removed') score += 15;

    // Volatility
    if (metrics.volatility > 0.5) score += 5;

    // Redirect Intelligence
    if (metrics.redirects.hasExternal) score += 25; // High risk: Open Redirect potential
    if (metrics.redirects.chainCount > 0 && metrics.redirects.volatility > 0.5) score += 10; // Unstable redirects often mean logic flux

    return Math.min(score, 100);
}

export function generateIntelligence(path: string, snapshots: Snapshot[], liveStatus: any, riskLevel: string, drift: string): IntelligenceMetrics {
    const filename = path.split('/').pop() || '';
    const ext = filename.includes('.') ? filename.split('.').pop() || '' : '';

    const semType = classifyFilename(filename);
    const isDeep = analyzeDepth(path);
    const isComp = isCompressionArtifact(ext);
    const volatility = calculateVolatility(snapshots);
    const isArchiveOnly = drift === 'Removed' || (liveStatus === 'unreachable' || liveStatus === 404);

    // New Redirect Analysis
    const redirects = analyzeRedirects(snapshots, path);

    const priority = calculatePriority({
        semType,
        isDeep,
        isComp,
        volatility,
        riskLevel,
        drift,
        redirects
    });

    const tags = [];
    if (semType === 'human') tags.push('Human-Named');
    if (isDeep) tags.push('Deep-Nest');
    if (isComp) tags.push('Compression');
    if (isArchiveOnly) tags.push('Archive-Only');
    if (volatility > 0.5) tags.push('Volatile');

    // Redirect Tags
    if (redirects.hasExternal) tags.push('Open-Redirect-Risk');
    if (redirects.chainCount > 2) tags.push('Redirect-Chain');

    const temporalDensity = calculateTemporalDensity(snapshots);

    return {
        semanticType: semType,
        isDeeplyNested: isDeep,
        isArchiveOnly,
        isCompressionArtifact: isComp,
        volatilityScore: volatility,
        priorityScore: priority,
        risktags: tags,
        redirectHistory: redirects,
        temporalDensity
    };
}
