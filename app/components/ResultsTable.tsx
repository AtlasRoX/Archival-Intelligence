'use client';

import { useState, useMemo, KeyboardEvent, useRef } from 'react';
import Sparkline from './Sparkline';

interface Snapshot {
    url: string;
    extension: string;
    firstSeen: string;
    lastSeen: string;
    count: number;
    status: string;
    drift: string;
    sensitivity?: string;
    risk?: string;
    priority: number;
    tags: string[];
    semanticType: string;
    temporalDensity?: Record<string, number>;
}

type SortField = keyof Snapshot | 'age';
type SortDirection = 'asc' | 'desc';

export default function ResultsTable({ data }: { data: Snapshot[] }) {
    const [sortField, setSortField] = useState<SortField>('lastSeen');
    const [sortDir, setSortDir] = useState<SortDirection>('desc');
    const [focusedRow, setFocusedRow] = useState<number>(-1);

    // Column Width State
    const [viewMode, setViewMode] = useState<'table' | 'grid'>('grid');

    // Column Width State
    const [colWidths, setColWidths] = useState<Record<string, number>>({
        priority: 100,
        url: 400,
        tags: 200,
        firstSeen: 100,
        age: 80,
        lastSeen: 100,
        count: 80,
        status: 120,
        drift: 100
    });

    // Resize Logic
    const dragRef = useRef<{ col: string, startX: number, startWidth: number } | null>(null);

    const onMouseDown = (e: React.MouseEvent, col: string) => {
        e.preventDefault();
        e.stopPropagation();
        dragRef.current = { col, startX: e.clientX, startWidth: colWidths[col] };
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    };

    const onMouseMove = (e: MouseEvent) => {
        if (!dragRef.current) return;
        const { col, startX: sX, startWidth: sW } = dragRef.current;
        const diff = e.clientX - sX;
        const newWidth = Math.max(50, sW + diff);
        setColWidths(prev => ({ ...prev, [col]: newWidth }));
    };

    const onMouseUp = () => {
        dragRef.current = null;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    };

    if (!data || data.length === 0) {
        return (
            <div className="text-secondary text-sm text-mono">
                No artifacts found or analysis pending...
            </div>
        );
    }

    // Helper: Calculate Age in Days
    const getAgeDays = (dateStr: string) => {
        if (!dateStr || dateStr.length < 8) return 0;
        const y = parseInt(dateStr.substring(0, 4));
        const m = parseInt(dateStr.substring(4, 6)) - 1;
        const d = parseInt(dateStr.substring(6, 8));
        const first = new Date(y, m, d);
        const now = new Date();
        const diff = now.getTime() - first.getTime();
        return Math.floor(diff / (1000 * 60 * 60 * 24));
    };

    // Sorting Logic
    const sortedData = useMemo(() => {
        return [...data].sort((a, b) => {
            let valA: any = a[sortField as keyof Snapshot];
            let valB: any = b[sortField as keyof Snapshot];

            if (sortField === 'age') {
                valA = getAgeDays(a.firstSeen);
                valB = getAgeDays(b.firstSeen);
            }

            if (valA < valB) return sortDir === 'asc' ? -1 : 1;
            if (valA > valB) return sortDir === 'asc' ? 1 : -1;
            return 0;
        });
    }, [data, sortField, sortDir]);

    const handleHeaderClick = (field: SortField) => {
        if (field === sortField) {
            setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
        } else {
            setSortField(field);
            setSortDir('asc');
        }
    };

    const handleKeyDown = (e: KeyboardEvent, idx: number) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setFocusedRow(Math.min(sortedData.length - 1, idx + 1));
            document.getElementById(`row-${idx + 1}`)?.focus();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setFocusedRow(Math.max(0, idx - 1));
            document.getElementById(`row-${idx - 1}`)?.focus();
        }
    };

    const Resizer = ({ col }: { col: string }) => (
        <div
            onMouseDown={(e) => onMouseDown(e, col)}
            onClick={(e) => e.stopPropagation()}
            style={{
                position: 'absolute',
                right: 0,
                top: 0,
                bottom: 0,
                width: '5px',
                cursor: 'col-resize',
                userSelect: 'none',
                backgroundColor: 'transparent',
                zIndex: 20
            }}
            className="resizer-handle"
        />
    );

    const renderCard = (row: Snapshot) => (
        <div style={{
            border: '1px solid var(--border-subtle)',
            borderRadius: '8px',
            backgroundColor: 'var(--bg-panel)',
            padding: 'var(--space-4)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-3)',
            height: '100%',
            position: 'relative',
            overflow: 'hidden'
        }}>
            {/* Priority Strip */}
            <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: '4px',
                backgroundColor: row.priority > 75 ? 'var(--color-amber-500)' : (row.priority > 40 ? 'var(--color-neutral-400)' : 'transparent')
            }} />

            {/* Header: URL & Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 'var(--space-1)' }}>
                <div style={{ flex: 1, overflow: 'hidden' }}>
                    <div style={{
                        fontWeight: 600,
                        fontSize: '0.9rem',
                        marginBottom: '4px',
                        wordBreak: 'break-all',
                        color: 'var(--text-primary)'
                    }}>
                        {row.url}
                    </div>
                </div>
                <div style={{
                    marginLeft: 'var(--space-3)',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    backgroundColor: row.priority > 75 ? 'var(--color-amber-100)' : 'var(--color-neutral-100)',
                    color: row.priority > 75 ? 'var(--color-amber-900)' : 'var(--text-secondary)',
                    whiteSpace: 'nowrap'
                }}>
                    SCORE: {row.priority}
                </div>
            </div>

            {/* Tags area */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                {row.semanticType !== 'human' && (
                    <span style={{ fontSize: '0.7rem', padding: '1px 5px', borderRadius: '4px', border: '1px solid var(--border-subtle)', color: 'var(--text-tertiary)' }}>
                        {row.semanticType.toUpperCase()}
                    </span>
                )}
                {row.tags && row.tags.map((tag: string, i: number) => (
                    <span key={i} style={{
                        fontSize: '0.7rem',
                        backgroundColor: 'var(--color-neutral-100)',
                        border: '1px solid var(--border-subtle)',
                        padding: '1px 5px',
                        borderRadius: '4px'
                    }}>
                        {tag}
                    </span>
                ))}
            </div>

            <div style={{ height: '1px', backgroundColor: 'var(--border-subtle)' }} />

            {/* Metrics Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)', fontSize: '0.8rem' }}>
                <div>
                    <span style={{ color: 'var(--text-tertiary)' }}>Status:</span>
                    <div style={{ fontWeight: 500 }}>
                        {row.status && row.status.includes('Live Unchanged')
                            ? <span className="status-slate">{row.status}</span>
                            : <span className="status-amber">{row.status}</span>
                        }
                    </div>
                </div>
                <div>
                    <span style={{ color: 'var(--text-tertiary)' }}>Drift:</span>
                    <div style={{ fontWeight: 500 }}>{row.drift}</div>
                </div>
                <div>
                    <span style={{ color: 'var(--text-tertiary)' }}>First Seen:</span>
                    <div>{row.firstSeen.substring(0, 4)}-{row.firstSeen.substring(4, 6)}-{row.firstSeen.substring(6, 8)}</div>
                </div>
                <div>
                    <span style={{ color: 'var(--text-tertiary)' }}>Last Seen:</span>
                    <div>{row.lastSeen.substring(0, 4)}-{row.lastSeen.substring(4, 6)}-{row.lastSeen.substring(6, 8)}</div>
                </div>
                <div>
                    <span style={{ color: 'var(--text-tertiary)' }}>Age:</span>
                    <div>{getAgeDays(row.firstSeen)} days</div>
                </div>
                <div>
                    <span style={{ color: 'var(--text-tertiary)' }}>Snapshots:</span>
                    <div>{row.count}</div>
                </div>

                {/* Sparkline Area - Spans 2 columns */}
                <div style={{ gridColumn: 'span 2', marginTop: 'var(--space-2)' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', marginBottom: '2px' }}>
                        Activity Timeline
                    </div>
                    <div style={{ height: '30px', display: 'flex', alignItems: 'flex-end', borderBottom: '1px solid var(--border-subtle)' }}>
                        {row.temporalDensity && Object.keys(row.temporalDensity).length > 0 ? (
                            <Sparkline data={row.temporalDensity} width={280} height={25} />
                        ) : (
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>No timeline data</span>
                        )}
                    </div>
                </div>
            </div>

            <div style={{ marginTop: 'auto', paddingTop: 'var(--space-2)' }}>
                <a href={row.url} target="_blank" rel="noopener noreferrer" style={{
                    fontSize: '0.8rem',
                    fontWeight: 500,
                    textDecoration: 'none',
                    color: 'var(--color-neutral-800)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                }}>
                    Open Archive ↗
                </a>
            </div>
        </div>
    );

    return (
        <div className="table-container" style={{ height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: 'var(--space-2)',
                borderBottom: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--bg-panel)'
            }}>
                <p className="text-xs text-secondary">
                    {data.length} records found.
                </p>
                <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <button
                        onClick={() => setViewMode('table')}
                        style={{
                            padding: '4px 8px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            borderRadius: '4px',
                            backgroundColor: viewMode === 'table' ? 'var(--color-neutral-200)' : 'transparent',
                            color: viewMode === 'table' ? 'var(--text-primary)' : 'var(--text-secondary)',
                            border: 'none',
                            cursor: 'pointer'
                        }}
                    >
                        TABLE
                    </button>
                    <button
                        onClick={() => setViewMode('grid')}
                        style={{
                            padding: '4px 8px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            borderRadius: '4px',
                            backgroundColor: viewMode === 'grid' ? 'var(--color-neutral-200)' : 'transparent',
                            color: viewMode === 'grid' ? 'var(--text-primary)' : 'var(--text-secondary)',
                            border: 'none',
                            cursor: 'pointer'
                        }}
                    >
                        GRID
                    </button>
                </div>
            </div>

            <div style={{ flex: 1, overflow: 'auto', padding: viewMode === 'grid' ? 'var(--space-4)' : 0 }}>
                {viewMode === 'table' ? (
                    <table style={{
                        width: '100%',
                        borderCollapse: 'separate',
                        borderSpacing: 0,
                        fontSize: '0.875rem',
                        textAlign: 'left',
                        tableLayout: 'fixed'
                    }}>
                        {/* THEAD */}
                        <thead style={{ position: 'sticky', top: 0, backgroundColor: 'var(--bg-panel)', zIndex: 10, boxShadow: '0 1px 0 var(--border-subtle)' }}>
                            <tr>
                                <th onClick={() => handleHeaderClick('priority')} style={{ position: 'relative', cursor: 'pointer', padding: 'var(--space-2)', fontWeight: 600, width: colWidths.priority }}>
                                    Priority {sortField === 'priority' && (sortDir === 'asc' ? '↑' : '↓')}
                                    <Resizer col="priority" />
                                </th>
                                <th onClick={() => handleHeaderClick('url')} style={{ position: 'relative', cursor: 'pointer', padding: 'var(--space-2)', fontWeight: 600, width: colWidths.url }}>
                                    Path / URL {sortField === 'url' && (sortDir === 'asc' ? '↑' : '↓')}
                                    <Resizer col="url" />
                                </th>
                                <th onClick={() => handleHeaderClick('tags')} style={{ position: 'relative', cursor: 'pointer', padding: 'var(--space-2)', fontWeight: 600, width: colWidths.tags }}>
                                    Risks {sortField === 'tags' && (sortDir === 'asc' ? '↑' : '↓')}
                                    <Resizer col="tags" />
                                </th>
                                <th onClick={() => handleHeaderClick('firstSeen')} style={{ position: 'relative', cursor: 'pointer', padding: 'var(--space-2)', fontWeight: 600, width: colWidths.firstSeen }}>
                                    First {sortField === 'firstSeen' && (sortDir === 'asc' ? '↑' : '↓')}
                                    <Resizer col="firstSeen" />
                                </th>
                                <th onClick={() => handleHeaderClick('age')} style={{ position: 'relative', cursor: 'pointer', padding: 'var(--space-2)', fontWeight: 600, width: colWidths.age }}>
                                    Age {sortField === 'age' && (sortDir === 'asc' ? '↑' : '↓')}
                                    <Resizer col="age" />
                                </th>
                                <th onClick={() => handleHeaderClick('lastSeen')} style={{ position: 'relative', cursor: 'pointer', padding: 'var(--space-2)', fontWeight: 600, width: colWidths.lastSeen }}>
                                    Last {sortField === 'lastSeen' && (sortDir === 'asc' ? '↑' : '↓')}
                                    <Resizer col="lastSeen" />
                                </th>
                                <th onClick={() => handleHeaderClick('count')} style={{ position: 'relative', cursor: 'pointer', padding: 'var(--space-2)', fontWeight: 600, textAlign: 'right', width: colWidths.count }}>
                                    Cnt {sortField === 'count' && (sortDir === 'asc' ? '↑' : '↓')}
                                    <Resizer col="count" />
                                </th>
                                <th onClick={() => handleHeaderClick('status')} style={{ position: 'relative', cursor: 'pointer', padding: 'var(--space-2)', fontWeight: 600, width: colWidths.status }}>
                                    Status {sortField === 'status' && (sortDir === 'asc' ? '↑' : '↓')}
                                    <Resizer col="status" />
                                </th>
                                <th onClick={() => handleHeaderClick('drift')} style={{ position: 'relative', cursor: 'pointer', padding: 'var(--space-2)', fontWeight: 600, width: colWidths.drift }}>
                                    Drift {sortField === 'drift' && (sortDir === 'asc' ? '↑' : '↓')}
                                    <Resizer col="drift" />
                                </th>
                            </tr>
                        </thead>
                        <tbody className="text-mono">
                            {sortedData.map((row, idx) => (
                                <tr
                                    key={idx}
                                    id={`row-${idx}`}
                                    tabIndex={0}
                                    onKeyDown={(e) => handleKeyDown(e, idx)}
                                    style={{
                                        borderBottom: '1px solid var(--border-subtle)',
                                        backgroundColor: focusedRow === idx ? 'var(--color-neutral-100)' : 'transparent',
                                        outline: 'none'
                                    }}
                                    onFocus={() => setFocusedRow(idx)}
                                >
                                    <td style={{ padding: 'var(--space-2)' }}>
                                        <div style={{
                                            display: 'inline-block',
                                            padding: '2px 6px',
                                            borderRadius: '4px',
                                            fontSize: '0.75rem',
                                            fontWeight: 600,
                                            backgroundColor: row.priority > 75 ? 'var(--color-amber-200)' : (row.priority > 40 ? 'var(--color-neutral-200)' : 'transparent'),
                                            color: row.priority > 75 ? 'var(--color-amber-900)' : 'var(--text-primary)',
                                        }}>
                                            {row.priority}
                                        </div>
                                    </td>
                                    <td style={{ padding: 'var(--space-2)', wordBreak: 'break-all' }}>
                                        <div style={{
                                            fontSize: '0.75rem',
                                            color: 'var(--text-secondary)',
                                            marginBottom: '2px',
                                            wordBreak: 'break-all'
                                        }} title={row.url}>
                                            {row.url}
                                        </div>
                                    </td>
                                    <td style={{ padding: 'var(--space-2)' }}>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                            {row.tags && row.tags.length > 0 ? row.tags.map((tag: string, i: number) => (
                                                <span key={i} style={{
                                                    fontSize: '0.7rem',
                                                    backgroundColor: 'var(--color-neutral-100)',
                                                    border: '1px solid var(--border-subtle)',
                                                    padding: '1px 4px',
                                                    borderRadius: '3px'
                                                }}>
                                                    {tag}
                                                </span>
                                            )) : <span style={{ color: 'var(--text-tertiary)' }}>-</span>}
                                        </div>
                                    </td>
                                    <td style={{ padding: 'var(--space-2)', wordBreak: 'break-all' }}>
                                        {row.firstSeen.substring(0, 4)}-{row.firstSeen.substring(4, 6)}-{row.firstSeen.substring(6, 8)}
                                    </td>
                                    <td style={{ padding: 'var(--space-2)', wordBreak: 'break-all' }}>
                                        {getAgeDays(row.firstSeen)}
                                    </td>
                                    <td style={{ padding: 'var(--space-2)', wordBreak: 'break-all' }}>
                                        {row.lastSeen.substring(0, 4)}-{row.lastSeen.substring(4, 6)}-{row.lastSeen.substring(6, 8)}
                                    </td>
                                    <td style={{ padding: 'var(--space-2)', textAlign: 'right', wordBreak: 'break-all' }}>{row.count}</td>
                                    <td style={{ padding: 'var(--space-2)', wordBreak: 'break-word' }}>
                                        {row.status && row.status.includes('Live Unchanged')
                                            ? <span className="status-slate" style={{ whiteSpace: 'normal', display: 'inline-block' }}>{row.status}</span>
                                            : <span className="status-amber" style={{ whiteSpace: 'normal', display: 'inline-block' }}>{row.status}</span>
                                        }
                                    </td>
                                    <td style={{ padding: 'var(--space-2)', wordBreak: 'break-word' }}>
                                        {row.drift === 'None' ? <span style={{ color: 'var(--text-tertiary)' }}>-</span> : row.drift}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                        gap: 'var(--space-4)',
                        alignContent: 'start'
                    }}>
                        {sortedData.map((row, idx) => (
                            <div key={idx}>
                                {renderCard(row)}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

