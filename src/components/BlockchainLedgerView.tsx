import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, RefreshCw, ShieldCheck } from 'lucide-react';
import type { HumanCreation } from '../types/archive';
import { exportAsJsonLd, triggerFileDownload } from '../utils/archiveExport';
import {
  GENESIS_PREVIOUS_HASH,
  formatShortHash,
  verifyCreationChain,
} from '../utils/blockchain';
import { HandTornDivider } from './PaperMarks';

interface BlockchainLedgerViewProps {
  creations: HumanCreation[];
  onSelectCreation: (creation: HumanCreation) => void;
}

export function BlockchainLedgerView({
  creations,
  onSelectCreation,
}: BlockchainLedgerViewProps) {
  const [simulateTamper, setSimulateTamper] = useState(false);
  const [verifyPulseCount, setVerifyPulseCount] = useState(0);

  const inspectedChain = useMemo(() => {
    const ordered = [...creations].sort(
      (a, b) => a.proof.blockIndex - b.proof.blockIndex
    );
    if (!simulateTamper || ordered.length === 0) return ordered;
    // Mutate a single character in block #1 inside the sandbox copy to prove tamper detection
    return ordered.map((item, idx) =>
      idx === 0 ? { ...item, content: `${item.content}（已被篡改一字）` } : item
    );
  }, [creations, simulateTamper]);

  const report = useMemo(() => {
    void verifyPulseCount;
    return verifyCreationChain(inspectedChain);
  }, [inspectedChain, verifyPulseCount]);

  const handleDownloadFullLedger = () => {
    const bundle = {
      protocol: 'HUMANITY-DECENTRALIZED-ARCHIVE-LEDGER-V1',
      verifiedAt: report.checkedAt,
      chainValid: report.isValid,
      chainMerkleRoot: report.chainMerkleRoot,
      genesisHash: GENESIS_PREVIOUS_HASH,
      blocks: inspectedChain.map((c) => JSON.parse(exportAsJsonLd(c))),
    };
    triggerFileDownload(
      `humanity-ledger-${report.totalBlocks}blocks.json`,
      JSON.stringify(bundle, null, 2),
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="max-w-[1160px] mx-auto px-5 md:px-8 pt-10 pb-20 space-y-10">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <p className="font-archive-mono text-xs tracking-[0.16em] text-slate-500 uppercase">
            HUMANITY LEDGER · FIPS 180-4 SHA-256 哈希链
          </p>
          <h1 className="font-hand text-5xl text-slate-900 leading-tight">
            不可篡改的人类记忆账本
          </h1>
          <p className="text-[15px] leading-[1.85] text-slate-600">
            每一件作品在落笔封印时，都会计算正文与元数据的 SHA-256 指纹、默克尔树根与内容寻址 CID，并首尾相扣地链接在前一个区块的哈希之上。任何单字改写都会令校验立刻失效。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSimulateTamper(false);
              setVerifyPulseCount((n) => n + 1);
            }}
            className="glass-action-primary inline-flex items-center gap-2 px-4 py-2 text-sm whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>验证全链完整性</span>
          </button>

          <button
            type="button"
            onClick={() => setSimulateTamper((prev) => !prev)}
            aria-pressed={simulateTamper}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm whitespace-nowrap cursor-pointer ${
              simulateTamper ? 'glass-action-danger font-medium' : 'glass-action-secondary'
            }`}
          >
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            <span>{simulateTamper ? '恢复真实账本' : '模拟篡改检测'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadFullLedger}
            className="glass-action-secondary inline-flex items-center gap-2 px-4 py-2 text-sm whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>导出全链 JSON</span>
          </button>
        </div>
      </header>

      {/* Integrity Verification Banner */}
      <section
        aria-live="polite"
        data-testid="chain-verification-summary"
        className={`p-6 rounded-[14px] border ${
          report.isValid
            ? 'glass-card border-sky-500/25'
            : 'bg-rose-50/85 border-rose-500/40'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {report.isValid ? (
              <CheckCircle2
                className="w-5 h-5 text-sky-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="w-5 h-5 text-rose-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <div className="space-y-1">
              <p className="text-base font-semibold text-slate-900">
                {report.isValid
                  ? `全链校验通过：${report.validBlocks} / ${report.totalBlocks} 个存证区块完整无缺`
                  : `检测到哈希异常：${report.totalBlocks - report.validBlocks} 个区块内容与原始存证不符（模拟篡改演示）`}
              </p>
              <p className="font-archive-mono text-xs text-slate-600 break-all">
                全链默克尔根 (Chain Merkle Root)：{report.chainMerkleRoot}
              </p>
            </div>
          </div>

          <div className="text-xs font-archive-mono text-slate-500 shrink-0">
            核验时间 {report.checkedAt.slice(0, 19).replace('T', ' ')} UTC
          </div>
        </div>
      </section>

      <HandTornDivider />

      {/* Block List */}
      <section aria-label="存证区块明细" className="space-y-4">
        {[...report.details].reverse().map((detail) => {
          const item = inspectedChain.find((c) => c.id === detail.creationId);
          if (!item) return null;

          return (
            <div
              key={item.id}
              className={`glass-card p-5 sm:p-6 space-y-4 ${
                detail.valid ? '' : 'border-rose-500/40 bg-rose-50/50'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-archive-mono text-sm font-medium text-sky-700">
                    Block #{String(item.proof.blockIndex).padStart(5, '0')}
                  </span>
                  <h2 className="font-hand text-2xl text-slate-900">{item.title}</h2>
                  <span className="text-xs text-slate-500">
                    {item.authorName} · {item.eraLabel}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium ${
                      detail.valid ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {detail.valid ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>校验通过</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>哈希失配</span>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectCreation(item)}
                    className="text-xs text-slate-700 border-b border-slate-400 hover:border-slate-900 hover:text-slate-950 cursor-pointer whitespace-nowrap"
                  >
                    查阅原件
                  </button>
                </div>
              </div>

              {!detail.valid && detail.reason && (
                <p role="alert" className="text-xs text-rose-700 font-medium">
                  异常原因：{detail.reason}
                </p>
              )}

              <dl className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-900/8 font-archive-mono text-[11px] text-slate-600">
                <div>
                  <dt className="text-slate-500 font-sans mb-0.5">前序区块哈希</dt>
                  <dd title={item.proof.previousHash}>
                    {formatShortHash(item.proof.previousHash, 10, 8)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 font-sans mb-0.5">内容摘要 SHA-256</dt>
                  <dd title={item.proof.contentHash}>
                    {formatShortHash(item.proof.contentHash, 10, 8)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 font-sans mb-0.5">本区块封印哈希</dt>
                  <dd className="text-slate-900 font-medium" title={item.proof.blockHash}>
                    {formatShortHash(item.proof.blockHash, 10, 8)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 font-sans mb-0.5">内容寻址 CID</dt>
                  <dd title={item.proof.cid}>{formatShortHash(item.proof.cid, 12, 8)}</dd>
                </div>
              </dl>
            </div>
          );
        })}
      </section>
    </div>
  );
}
