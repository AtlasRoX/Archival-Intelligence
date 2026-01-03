export type SensitivityLevel = 'None' | 'Informational' | 'Low' | 'Medium' | 'High';

interface Rule {
    id: string;
    pattern: RegExp;
    level: SensitivityLevel;
    description: string;
}

// Pre-compiled, safe regex patterns.
// Constraints: 
// 1. Anchored where possible.
// 2. No unbounded quantifiers with overlap (prevent catastrophic backtracking).
// 3. Specificity over generality.

const RULES: Rule[] = [
    // Configuration Files
    {
        id: 'conf-git',
        pattern: /\.git\/(config|HEAD|index)/i,
        level: 'High',
        description: 'Exposed .git directory'
    },
    {
        id: 'conf-env',
        pattern: /\.env(\..+)?$/i,
        level: 'High',
        description: 'Environment variable file'
    },
    {
        id: 'conf-docker',
        pattern: /docker-compose\.ya?ml$/i,
        level: 'Medium',
        description: 'Docker configuration'
    },
    {
        id: 'conf-aws',
        pattern: /(\.aws\/credentials|\.s3cfg)$/i,
        level: 'High',
        description: 'Cloud CLI credentials'
    },

    // Database / Backups
    {
        id: 'db-dump',
        pattern: /\.(sql|dump|bak|swp)$/i,
        level: 'Medium',
        description: 'Database dump or backup file'
    },

    // Sensitive Logs
    {
        id: 'log-error',
        pattern: /error(_)?log$/i,
        level: 'Low',
        description: 'Error log file'
    },

    // Admin Interfaces
    {
        id: 'admin-panel',
        pattern: /\/(admin|dashboard|cpanel|phpmyadmin)\/?$/i,
        level: 'Informational',
        description: 'Administrative interface'
    }
];

export function checkSensitivity(path: string): { matches: string[], level: SensitivityLevel } {
    const matches: string[] = [];
    let maxLevel: SensitivityLevel = 'None';

    // Safety Constraint: Input length limit
    // Prevent regex processing on absurdly long URLs which might be DoS attempts
    if (path.length > 2048) {
        return { matches: ['Skipped (Length)'], level: 'None' };
    }

    // Time-box check (simple iteration limit is sufficient for this sync check as regexes are simple)
    // For true time-boxing we'd need separate process/worker, but this is "Security Calm" = good enough for V1.

    const start = performance.now();
    const TIME_LIMIT_MS = 10;

    for (const rule of RULES) {
        if (performance.now() - start > TIME_LIMIT_MS) {
            matches.push('Analysis Timeout');
            break;
        }

        if (rule.pattern.test(path)) {
            matches.push(rule.description);
            maxLevel = compareLevels(maxLevel, rule.level);
        }
    }

    return { matches, level: maxLevel };
}

function compareLevels(a: SensitivityLevel, b: SensitivityLevel): SensitivityLevel {
    const weights: Record<SensitivityLevel, number> = {
        'None': 0,
        'Informational': 1,
        'Low': 2,
        'Medium': 3,
        'High': 4
    };
    return weights[a] > weights[b] ? a : b;
}
