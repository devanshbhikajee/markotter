import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';

export function ToolActions({ children }: { children: ReactNode }) {
  const target = document.getElementById('tool-actions');
  return target ? createPortal(children, target) : children;
}
