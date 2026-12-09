import React, { useState } from 'react';
import GridLayout, { type Layout } from 'react-grid-layout/legacy';
import 'react-grid-layout/css/styles.css';
import { WidgetContainer } from './WidgetContainer';
import { trpc } from '../../lib/trpc';
import type { DashboardRange } from '../../../shared/dashboard-definition';
import { movedWidgetsOf, type DashboardWidget } from './widget-content';

interface DashboardGridProps {
  widgets: DashboardWidget[];
  isEditMode: boolean;
  dashboardId: string;
  range: DashboardRange;
}

export function DashboardGrid({ widgets, isEditMode, dashboardId, range }: DashboardGridProps) {
  const [layouts, setLayouts] = useState<Layout>(() =>
    widgets.map((widget) => ({
      i: widget.id,
      x: widget.position.x,
      y: widget.position.y,
      w: widget.position.w,
      h: widget.position.h,
      minW: 2,
      minH: 2,
    }))
  );

  const arrangeWidgetsMutation = trpc.dashboards.arrangeWidgets.useMutation();

  const handleLayoutChange = (newLayout: Layout) => {
    if (!isEditMode) return;

    // The grid also reports the layout when it opens: only a widget that really moved is saved.
    const moved = movedWidgetsOf(layouts, newLayout);
    setLayouts(newLayout);
    if (moved.length === 0) return;

    arrangeWidgetsMutation.mutate({
      dashboardId,
      widgets: moved,
    });
  };

  return (
    <GridLayout
      className="layout"
      layout={layouts}
      cols={12}
      rowHeight={100}
      width={1200}
      isDraggable={isEditMode}
      isResizable={isEditMode}
      onLayoutChange={handleLayoutChange}
      compactType="vertical"
      preventCollision={false}
    >
      {widgets.map((widget) => (
        <div key={widget.id}>
          <WidgetContainer dashboardId={dashboardId} widget={widget} range={range} isEditMode={isEditMode} />
        </div>
      ))}
    </GridLayout>
  );
}
