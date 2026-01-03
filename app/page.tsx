'use client';

import { useState } from 'react';
import DomainInput from './components/DomainInput';
import ResultsTable from './components/ResultsTable';
import ExportPanel from './components/ExportPanel';
import DisclosurePanel from './components/DisclosurePanel';

export default function Home() {
  const [data, setData] = useState<any[]>([]);
  const [domain, setDomain] = useState<string>('');
  const [stackProfile, setStackProfile] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);

  const handleAnalysisStart = () => {
    setData([]);
    setStackProfile(null);
    setError(null);
  };

  const handleAnalysisComplete = (result: any) => {
    if (result && result.results) {
      setData(result.results);
      setDomain(result.domain);
      if (result.stackProfile) {
        setStackProfile(result.stackProfile);
      }
    }
  };

  const handleAnalysisError = (msg: string) => {
    setError(msg);
  };

  return (
    <main className="container" style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', paddingBottom: 0 }}>
      {/* Header & Controls - Collapsible */}
      <div style={{
        flexShrink: 0,
        paddingTop: isHeaderVisible ? 'var(--space-8)' : 'var(--space-4)',
        transition: 'all 0.3s ease'
      }}>
        {isHeaderVisible && (
          <div className="fade-in">
            <header style={{ marginBottom: 'var(--space-6)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <div>
                  <h1>Archival Intelligence Dashboard</h1>
                  <p className="text-secondary text-sm">Internal Intelligence Instrument. Authorized Access Only.</p>
                </div>
              </div>
            </header>

            <div className="bg-panel" style={{ padding: 'var(--space-6)', maxWidth: '100%', marginBottom: 'var(--space-4)' }}>
              <h2>Target Entry</h2>
              <p className="text-sm text-secondary" style={{ marginBottom: 'var(--space-4)' }}>
                Enter domain for historical exposure analysis.
              </p>
              <DomainInput
                onAnalysisStart={handleAnalysisStart}
                onAnalysisComplete={handleAnalysisComplete}
                onAnalysisError={handleAnalysisError}
              />
              {error && (
                <div className="text-mono text-xs status-amber" style={{ marginTop: 'var(--space-4)' }}>
                  {error}
                </div>
              )}
            </div>

            {/* Global Stack Fingerprint Panel */}
            {stackProfile && (
              <div className="bg-panel" style={{ padding: 'var(--space-6)', maxWidth: '100%', marginBottom: 'var(--space-4)', borderLeft: '4px solid var(--color-primary-500)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>DETECTED STACK DNA</h3>
                    <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '4px' }}>
                      {stackProfile.primaryLanguage}
                    </div>
                  </div>
                  {stackProfile.frameworks.length > 0 && (
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>Frameworks</div>
                      <div style={{ display: 'flex', gap: '4px', marginTop: '4px' }}>
                        {stackProfile.frameworks.map((fw: string, i: number) => (
                          <span key={i} style={{ fontSize: '0.75rem', padding: '2px 6px', backgroundColor: 'var(--bg-app)', borderRadius: '4px', border: '1px solid var(--border-subtle)' }}>
                            {fw}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                {/* Extension Distribution */}
                <div style={{ marginTop: 'var(--space-4)', paddingTop: 'var(--space-2)', borderTop: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', marginBottom: '4px' }}>FILE SIGNATURES</div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {Object.entries(stackProfile.detectedExtensions).slice(0, 8).map(([ext, count], i) => (
                      <div key={i} style={{ fontSize: '0.8rem' }}>
                        <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>.{ext}</span>
                        <span style={{ color: 'var(--text-tertiary)', marginLeft: '4px' }}>x{count as number}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}


            <DisclosurePanel />
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={() => setIsHeaderVisible(!isHeaderVisible)}
              style={{
                background: 'none',
                border: '1px solid var(--border-subtle)',
                borderRadius: '4px',
                padding: '4px 8px',
                cursor: 'pointer',
                color: 'var(--text-secondary)',
                fontSize: '0.75rem',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
              title={isHeaderVisible ? "Collapse Header" : "Expand Header"}
            >
              {isHeaderVisible ? '▲ Less' : '▼ More'}
            </button>
            <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', margin: 0 }}>
              {isHeaderVisible ? 'Analysis Artifacts' : `Active Operation: ${domain || 'Idle'}`}
            </h3>
          </div>
          <ExportPanel data={data} domain={domain} />
        </div>
      </div>

      {/* Table Area - Flexible & Scrollable */}
      <section style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-panel)', borderTop: '1px solid var(--border-subtle)' }}>
        <ResultsTable data={data} />
      </section>
    </main>
  );
}
