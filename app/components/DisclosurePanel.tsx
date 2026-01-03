'use client';

import { useState, useEffect } from 'react';

export default function DisclosurePanel() {
    const [timeLeft, setTimeLeft] = useState<string>('24:00:00');

    useEffect(() => {
        // Simple countdown simulation for "Session Retention"
        const interval = setInterval(() => {
            const now = new Date();
            const tomorrow = new Date();
            tomorrow.setHours(24, 0, 0, 0); // Next midnight
            const diff = tomorrow.getTime() - now.getTime();

            const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
            const m = Math.floor((diff / (1000 * 60)) % 60);
            const s = Math.floor((diff / 1000) % 60);

            setTimeLeft(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div style={{
            marginTop: 'var(--space-6)',
            padding: 'var(--space-4)',
            backgroundColor: 'var(--bg-panel)',
            borderTop: '1px solid var(--border-subtle)',
            fontSize: '0.75rem',
            color: 'var(--text-secondary)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 'var(--space-4)'
        }}>
            <div>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>CURRENT RATE LIMITS</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--color-success-500)' }}></span>
                    Wayback: ~15 req/min (Dynamic)
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--color-neutral-400)' }}></span>
                    Live: Passive Only
                </div>
            </div>

            <div>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>REQUEST METHODS</div>
                <div className="text-mono">GET (Archive/CDX)</div>
                <div className="text-mono" style={{ marginTop: '2px' }}>HEAD (Live Verification)</div>
            </div>

            <div>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>DATA RETENTION COUNTDOWN</div>
                <div className="text-mono" style={{ fontSize: '1.1em', color: 'var(--color-amber-600)' }}>
                    {timeLeft}
                </div>
                <div style={{ fontSize: '0.7rem', opacity: 0.8 }}>Local Session Buffer Only</div>
            </div>
        </div>
    );
}
