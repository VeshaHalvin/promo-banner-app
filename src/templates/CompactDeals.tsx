import type { TemplateRenderProps } from './types';
import { GridTemplate } from './ClassicGrid';

export function CompactDeals(props: TemplateRenderProps) {
  return <GridTemplate {...props} columns={4} boardColor="#1d3557" />;
}
