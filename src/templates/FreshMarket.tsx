import type { TemplateRenderProps } from './types';
import { GridTemplate } from './ClassicGrid';

export function FreshMarket(props: TemplateRenderProps) {
  return <GridTemplate {...props} columns={3} boardColor="#f7faf5" />;
}
