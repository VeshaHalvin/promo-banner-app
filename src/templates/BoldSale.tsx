import type { TemplateRenderProps } from './types';
import { GridTemplate } from './ClassicGrid';

export function BoldSale(props: TemplateRenderProps) {
  return <GridTemplate {...props} columns={2} boardColor="#111111" />;
}
