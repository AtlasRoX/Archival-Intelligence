'use client';

import { useState, useEffect } from 'react';
import { saveInputState, getInputState, clearInputState } from '@/lib/storage';

interface DomainInputProps {
    onAnalysisStart: () => void;
    onAnalysisComplete: (data: any) => void;
    onAnalysisError: (msg: string) => void;
}

export default function DomainInput({ onAnalysisStart, onAnalysisComplete, onAnalysisError }: DomainInputProps) {
    const [domain, setDomain] = useState('');
    const [status, setStatus] = useState<'idle' | 'scanning' | 'complete' | 'error'>('idle');
    const [searchMode, setSearchMode] = useState<'domain' | 'subdomain' | 'path' | 'sensitive'>('domain');
    const [isLoaded, setIsLoaded] = useState(false);

    // Initialize from IndexedDB
    useEffect(() => {
        getInputState().then((state) => {
            if (state) {
                setDomain(state.domain);
                setSearchMode(state.mode as any);
            }
            setIsLoaded(true);
        });
    }, []);

    const handleDomainChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        setDomain(val);

        if (val.trim() === '') {
            clearInputState();
        } else {
            saveInputState(val, searchMode);
        }
    };

    const handleModeChange = (mode: string) => {
        setSearchMode(mode as any);
        if (domain.trim() !== '') {
            saveInputState(domain, mode);
        }
    };


    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        // Allow slashes for path mode, but generally clean up protocol
        const cleanDomain = domain.trim().toLowerCase().replace(/^https?:\/\//, '');
        // Note: We don't remove trailing slash automatically if it's path mode, user might want directory listing.
        // But typically CDX uses * for end. We'll handle * on server or assume clean base.
        // Let's remove trailing slash for consistency, server adds /*
        const normalizedDomain = cleanDomain.replace(/\/$/, '');

        // Constraint: Basic validation
        // Adjusted regex to allow slashes if mode allows, but keeping it simple: just need at least one dot.
        if (!normalizedDomain.includes('.') || normalizedDomain.length < 4) {
            setStatus('error');
            onAnalysisError('Invalid input format.');
            return;
        }

        setStatus('scanning');
        onAnalysisStart();

        try {
            const res = await fetch('/api/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ domain: normalizedDomain, mode: searchMode })
            });

            if (!res.ok) {
                throw new Error('Analysis request failed');
            }

            const data = await res.json();

            if (data.error) {
                throw new Error(data.error);
            }

            setStatus('complete');
            onAnalysisComplete(data);
        } catch (err: any) {
            setStatus('error');
            onAnalysisError(err.message || 'Analysis failed');
        }
    };

    return (
        <form onSubmit={handleSubmit} className="input-group" style={{ marginBottom: 'var(--space-6)' }}>
            <div style={{ marginBottom: 'var(--space-3)', display: 'flex', gap: 'var(--space-4)' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    <input
                        type="radio"
                        name="mode"
                        value="domain"
                        checked={searchMode === 'domain'}
                        onChange={(e) => handleModeChange(e.target.value)}
                        style={{ accentColor: 'var(--color-neutral-800)' }}
                    />
                    Main Domain
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    <input
                        type="radio"
                        name="mode"
                        value="subdomain"
                        checked={searchMode === 'subdomain'}
                        onChange={(e) => handleModeChange(e.target.value)}
                        style={{ accentColor: 'var(--color-neutral-800)' }}
                    />
                    Wildcard (Subdomains)
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    <input
                        type="radio"
                        name="mode"
                        value="path"
                        checked={searchMode === 'path'}
                        onChange={(e) => handleModeChange(e.target.value)}
                        style={{ accentColor: 'var(--color-neutral-800)' }}
                    />
                    Specific Path
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    <input
                        type="radio"
                        name="mode"
                        value="sensitive"
                        checked={searchMode === 'sensitive'}
                        onChange={(e) => handleModeChange(e.target.value)}
                        style={{ accentColor: 'var(--color-neutral-800)' }}
                    />
                    Sensitive Files
                </label>
            </div>

            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <input
                    type="text"
                    value={domain}
                    onChange={handleDomainChange}
                    placeholder={searchMode === 'path' ? "example.com/foo/bar" : "example.com"}
                    disabled={status === 'scanning'}
                    className="text-mono"
                    style={{
                        flex: 1,
                        padding: 'var(--space-2) var(--space-3)',
                        borderRadius: '4px',
                        border: '1px solid var(--border-subtle)',
                        backgroundColor: 'var(--bg-app)',
                        color: 'var(--text-primary)',
                        fontSize: '0.875rem'
                    }}
                />
                <button
                    type="submit"
                    disabled={status === 'scanning'}
                    style={{
                        padding: 'var(--space-2) var(--space-4)',
                        backgroundColor: 'var(--color-neutral-800)',
                        color: '#FFF',
                        borderRadius: '4px',
                        fontSize: '0.875rem',
                        fontWeight: 500,
                        opacity: status === 'scanning' ? 0.7 : 1
                    }}
                >
                    {status === 'scanning' ? 'Scanning...' : 'Initialize Analysis'}
                </button>
            </div>

            {/* Status Message - No red/green panic */}
            {status === 'error' && (
                <div
                    className="text-mono text-xs"
                    style={{
                        marginTop: 'var(--space-2)',
                        color: 'var(--color-amber-900)',
                        backgroundColor: 'var(--color-amber-100)',
                        padding: 'var(--space-1) var(--space-2)',
                        borderRadius: '2px',
                        display: 'inline-block'
                    }}
                >
                    ⚠ Analysis failed or invalid input.
                </div>
            )}

            {status === 'scanning' && (
                <div
                    className="text-mono text-xs text-secondary"
                    style={{
                        marginTop: 'var(--space-2)',
                    }}
                >
                    Operation active. Scanning archives...
                </div>
            )}
        </form>
    );
}
