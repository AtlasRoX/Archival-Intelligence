'use client';

interface SparklineProps {
    data: Record<string, number>;
    width?: number;
    height?: number;
    color?: string;
}

export default function Sparkline({ data, width = 100, height = 30, color = 'var(--color-primary-500)' }: SparklineProps) {
    if (!data || Object.keys(data).length === 0) return null;

    const years = Object.keys(data).sort();
    const minYear = parseInt(years[0]);
    const maxYear = parseInt(years[years.length - 1]);
    const maxVal = Math.max(...Object.values(data));

    // Normalize years to fill the width
    const totalYears = maxYear - minYear + 1;
    // Cap bar width to prevent massive blocks for sparse data
    const maxBarWidth = 40;
    const computedBarWidth = (width / totalYears) - 1;
    const barWidth = Math.min(maxBarWidth, Math.max(2, computedBarWidth));

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }} title="Activity Density (Yearly)">
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
                {Array.from({ length: totalYears }).map((_, i) => {
                    const year = (minYear + i).toString();
                    const val = data[year] || 0;
                    if (val === 0) return null;

                    const barHeight = (val / maxVal) * height;

                    // Simple positioning: if bar is capped, it aligns left in its slot. 
                    // To look better, let's center it in its slot if width was capped.
                    const slotWidth = width / totalYears;
                    const x = (i * slotWidth) + ((slotWidth - barWidth) / 2);
                    const y = height - barHeight;

                    return (
                        <rect
                            key={year}
                            x={x}
                            y={y}
                            width={barWidth}
                            height={Math.max(1, barHeight)} // Minimal 1px visibility
                            fill={color}
                            opacity={0.8}
                            rx={1} // Slight rounded corner
                        >
                            <title>{year}: {val} changes</title>
                        </rect>
                    );
                })}
            </svg>
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: '0.6rem', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                <span>{minYear}</span>
                <span>{maxYear}</span>
            </div>
        </div>
    );
}
