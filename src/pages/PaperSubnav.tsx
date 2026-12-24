import type { ReactNode } from 'react';
import { Archive, Layers, Pencil } from 'lucide-react';
import { href, useSite } from '../core/Site';

export type SiteData = ReturnType<typeof useSite>;
export type CatalogQuestion = SiteData['catalog']['questions'][number];
export type CatalogMaterial = SiteData['catalog']['materials'][number];
export type CatalogCourse = SiteData['catalog']['courses'][number];

export const DEFAULT_QUESTION_KINDS = [
  '单选题',
  '多选题',
  '填空题',
  '计算题',
  '证明题',
  '简答题',
] as const;

export function PaperSubnav(): ReactNode {
  const { path, params, basket } = useSite();
  const isPractice = path === '/practice';
  const isHistory = path === '/compose' && params.history === '1';
  const isCompose = path === '/compose' && !isHistory;

  return (
    <nav className="subnav a3-subnav" aria-label="找题组卷栏目">
      <a
        href={href('/practice')}
        className={isPractice ? 'active' : undefined}
        aria-current={isPractice ? 'page' : undefined}
      >
        <Pencil size={15} aria-hidden="true" />
        <span>找题</span>
      </a>
      <a
        href={href('/compose')}
        className={isCompose ? 'active' : undefined}
        aria-current={isCompose ? 'page' : undefined}
      >
        <Layers size={15} aria-hidden="true" />
        <span>智能组卷</span>
        {basket.length > 0 ? (
          <span className="a3-subnav-count" aria-label={`已选 ${basket.length} 题`}>
            {basket.length}
          </span>
        ) : null}
      </a>
      <a
        href={href('/compose', { history: '1' })}
        className={isHistory ? 'active' : undefined}
        aria-current={isHistory ? 'page' : undefined}
      >
        <Archive size={15} aria-hidden="true" />
        <span>历史试卷</span>
      </a>
    </nav>
  );
}
