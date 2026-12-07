import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || '档案页面加载时遇到了意外波动。',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Archive ErrorBoundary caught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#F4EFE6] text-[#1E1B18]">
          <div className="max-w-lg w-full paper-sheet-xuan border border-[#D6CEBE] p-8 space-y-5">
            <h1 className="font-hand text-3xl text-[#1E1B18]">纸页暂时折叠</h1>
            <p className="text-sm text-[#575049] leading-relaxed">
              阅读空间遇到了一个临时异常。你的本地与云端存档依然安全，点击下方按钮可重新展开档案。
            </p>
            <p className="font-archive-mono text-xs text-[#736A60] break-all border-t border-[#D6CEBE] pt-3">
              {this.state.errorMessage.slice(0, 220)}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#9A3412] text-[#FAF7F0] text-sm hover:bg-[#7C2D12] transition-colors cursor-pointer"
            >
              重新展开档案馆
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
