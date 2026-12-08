import React from 'react';
import { cn } from './cn';
import { LOGO_SVG } from './logoSvg';

/**
 * The Block Forge mark: three placed blocks and a white block dropping into the last gap, on
 * the yellow tile, in the game's bevelled block style. `animate` drops the white block in on
 * mount and again now and then (off with Reduce motion).
 */
export function BlockForgeLogo({ size = 56, animate = false, className }: { size?: number; animate?: boolean; className?: string }) {
  return (
    <span
      role="img"
      aria-label="Block Forge"
      className={cn('nx-logo inline-block shrink-0', animate && 'nx-logo-animate', className)}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: LOGO_SVG }}
    />
  );
}
