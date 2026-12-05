'use client';

import React, { memo } from 'react';
import {
  BarChart as BarChartIcon,
  LineChart as LineChartIcon,
  TrendingUp,
} from 'lucide-react';

interface ChartCardProps {
  title: string;
  children: React.ReactNode;
  className?: string;
  'aria-label'?: string;
}

const ChartCard = memo(({ title, children, className, 'aria-label': ariaLabel }: ChartCardProps) => (
  <div
    className={`rounded-xl bg-card p-4 border border-border ${className || ''}`}
    aria-label={ariaLabel || title}
  >
    <div className="mb-3 flex items-center justify-between">
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      <TrendingUp size={16} className="text-muted-foreground" aria-hidden="true" />
    </div>
    <div className="w-full" role="img" aria-label={`Gráfico de ${title}`}>
      {children}
    </div>
  </div>
));

ChartCard.displayName = 'ChartCard';

// Wrapper para gráficos de barras
interface BarChartWrapperProps {
  data: unknown[];
  children: React.ReactNode;
}

export function BarChartWrapper({ data, children }: BarChartWrapperProps) {
  return (
    <ResponsiveContainer width="100%" height={200} aria-hidden="true">
      {children}
    </ResponsiveContainer>
  );
}

BarChartWrapper.displayName = 'BarChartWrapper';

// Wrapper para gráficos de linha
export function LineChartWrapper({ children }: { children: React.ReactNode }) {
  return (
    <ResponsiveContainer width="100%" height={200} aria-hidden="true">
      {children}
    </ResponsiveContainer>
  );
}

LineChartWrapper.displayName = 'LineChartWrapper';

export default ChartCard;
export { type ChartCardProps };