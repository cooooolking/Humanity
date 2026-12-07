import { useState } from 'react';
import type { User } from 'firebase/auth';
import { Download, LogIn, LogOut } from 'lucide-react';
import type { HumanCreation } from '../types/archive';
import {
  ERA_METADATA,
  MEDIUM_LABELS,
  exportAsJsonLd,
  triggerFileDownload,
} from '../utils/archiveExport';
import { formatShortHash } from '../utils/blockchain';
import { POOL_STATUS_LABELS } from '../utils/appraisalPool';
import { HandTornDivider } from './PaperMarks';

interface CollectionViewProps {
  user: User | null;
  authError: string | null;
  creations: HumanCreation[];
  bookmarkedIds: Set<string>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSelectCreation: (creation: HumanCreation) => void;
  onOpenRevise: (creation: HumanCreation) => void;
  onOpenStudio: () => void;
}

export function CollectionView({
  user,
  authError,
  creations,
  bookmarkedIds,
  onSignIn,
  onSignOut,
  onSelectCreation,
  onOpenRevise,
  onOpenStudio,
}: CollectionViewProps) {
  const [section, setSection] = useState<'bookmarked' | 'authored'>('bookmarked');

  const bookmarkedItems = creations.filter((c) => bookmarkedIds.has(c.id));
  const authoredItems = creations.filter(
    (c) =>
      c.source === 'local' ||
      c.authorId === 'local-archivist' ||
      (user && c.authorId === user.uid)
  );

  const visibleItems = section === 'bookmarked' ? bookmarkedItems : authoredItems;

  const handleExportCollection = () => {
    const itemsToExport =
      bookmarkedItems.length > 0 ? bookmarkedItems : authoredItems;
    const bundle = {
      exportedAt: new Date().toISOString(),
      archivist: user?.displayName ?? '本地档案守护者',
      count: itemsToExport.length,
      items: itemsToExport.map((c) => JSON.parse(exportAsJsonLd(c))),
    };
    triggerFileDownload(
      'humanity-my-collection.json',
      JSON.stringify(bundle, null, 2),
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="max-w-[1060px] mx-auto px-5 md:px-8 pt-10 pb-20 space-y-10">
      {/* Archivist Profile & Firebase Account Panel */}
      <section className="glass-card p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <p className="font-archive-mono text-xs tracking-[0.16em] text-slate-500 uppercase">
            HUMANITY PERSONAL VAULT · 个人藏品
          </p>
          <h1 className="font-hand text-4xl text-slate-900">
            {user ? `${user.displayName ?? '档案守护者'}的珍藏柜` : '我的珍藏与手稿'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {user
              ? '你已连接云端档案账户，新落笔的手迹将先投入社区鉴定池并同步保存至数据库。'
              : '当前处于本地守护模式，你的创作与珍藏保存在本机浏览器中。登录 Google 账号即可跨设备同步。'}
          </p>
          {authError && (
            <p role="alert" className="text-xs text-rose-700">
              {authError}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="glass-action-secondary inline-flex items-center gap-2 px-4 py-2 text-sm cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>退出登录</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="glass-action-primary inline-flex items-center gap-2 px-5 py-2 text-sm cursor-pointer"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>登录 Google 同步云端</span>
            </button>
          )}

          {(bookmarkedItems.length > 0 || authoredItems.length > 0) && (
            <button
              type="button"
              onClick={handleExportCollection}
              className="glass-action-secondary inline-flex items-center gap-2 px-4 py-2 text-sm cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>打包导出珍藏</span>
            </button>
          )}
        </div>
      </section>

      {/* Switch Tabs */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-900/10 pb-3">
        <div role="tablist" aria-label="个人藏品分类" className="flex items-center gap-6">
          <button
            type="button"
            role="tab"
            aria-selected={section === 'bookmarked'}
            onClick={() => setSection('bookmarked')}
            className={`pb-2 text-sm cursor-pointer transition-colors ${
              section === 'bookmarked'
                ? 'text-slate-950 font-semibold border-b-2 border-slate-900'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            我珍藏的手迹 ({bookmarkedItems.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'authored'}
            onClick={() => setSection('authored')}
            className={`pb-2 text-sm cursor-pointer transition-colors ${
              section === 'authored'
                ? 'text-slate-950 font-semibold border-b-2 border-slate-900'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            我落笔的创作 ({authoredItems.length})
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenStudio}
          className="text-xs text-sky-700 font-medium hover:underline cursor-pointer whitespace-nowrap"
        >
          + 投递新创作入池
        </button>
      </div>

      {visibleItems.length === 0 ? (
        <div className="glass-card p-12 text-center space-y-4">
          <p className="font-hand text-3xl text-slate-900">
            {section === 'bookmarked' ? '珍藏柜尚且空着' : '你还没有落下第一笔'}
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            {section === 'bookmarked'
              ? '在星图地球或档案馆阅读时点击「珍藏」，即可把触动你的精神火花收集到这里。'
              : '不必等待灵感变得宏大或完美，写下你的创作投入鉴定池，与社区同行者共同打磨。'}
          </p>
          <button
            type="button"
            onClick={onOpenStudio}
            className="glass-action-primary px-5 py-2.5 text-sm cursor-pointer"
          >
            立即投递创作
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className={`glass-card ${
                item.poolStatus === 'takedown_countdown' ? 'border-rose-500/35' : ''
              } p-6 space-y-3 flex flex-col justify-between`}
            >
              <button
                type="button"
                onClick={() => onSelectCreation(item)}
                className="text-left space-y-3 cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {ERA_METADATA[item.era].label} · {MEDIUM_LABELS[item.medium]}
                  </span>
                  <span
                    className={`font-archive-mono ${
                      item.poolStatus === 'takedown_countdown'
                        ? 'text-rose-700 font-semibold'
                        : item.poolStatus === 'queued_public'
                        ? 'text-sky-700'
                        : ''
                    }`}
                  >
                    {POOL_STATUS_LABELS[item.poolStatus]}
                  </span>
                </div>
                <h2 className="font-hand text-2xl text-slate-900">{item.title}</h2>
                <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                  {item.excerpt}
                </p>
              </button>

              <div className="pt-3 border-t border-slate-900/8 flex items-center justify-between gap-3 text-xs text-slate-500">
                <span>
                  赞 {item.upvotes} · 踩 {item.downvotes} ·{' '}
                  <span className="font-archive-mono">
                    {formatShortHash(item.proof.blockHash, 6, 4)}
                  </span>
                </span>
                {item.poolStatus === 'takedown_countdown' && (
                  <button
                    type="button"
                    onClick={() => onOpenRevise(item)}
                    className="glass-action-primary px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    更正并重新提交
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <HandTornDivider />
    </div>
  );
}
