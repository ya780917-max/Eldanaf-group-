import {Component, type ErrorInfo, type ReactNode} from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen items-center justify-center bg-background-50 p-6 text-foreground-950"
        >
          <div className="w-full max-w-md rounded-2xl border border-background-300 bg-background-100 p-6 text-center shadow-lg">
            <h1 className="text-lg font-bold">حدث خطأ غير متوقع</h1>
            <p className="mt-2 text-xs leading-6 text-foreground-600">
              يرجى إعادة تحميل الصفحة أو التأكد من تسجيل الدخول بحساب المالك الصحيح.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex h-10 cursor-pointer items-center justify-center rounded-lg bg-primary-600 px-5 text-xs font-bold text-white hover:bg-primary-700"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
