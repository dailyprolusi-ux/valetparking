import React, { ErrorInfo } from 'react';

export class ErrorBoundary extends React.Component<any, any> {
  constructor(props: any) {
    super(props);
    (this as any).state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  render() {
    const self = this as any;
    if (self.state.hasError) {
      let errorMessage = 'Terjadi gangguan saat memuat aplikasi.';
      try {
        const parsed = JSON.parse(self.state.error?.message || '');
        if (parsed.error && parsed.error.toLowerCase().includes('permission')) {
          errorMessage =
            'Akses ditolak oleh aturan keamanan database. Pastikan Anda masuk dengan akun yang memiliki izin sesuai.';
        }
      } catch {
        // Non-JSON error
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-bg-light p-4">
          <div className="bg-white p-8 rounded-2xl border border-slate-200 max-w-md w-full space-y-5">
            <div>
              <h2 className="text-lg font-bold text-danger-red">Terjadi Kesalahan Sistem</h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{errorMessage}</p>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="w-full bg-primary-blue hover:bg-primary-hover text-white py-3 rounded-xl font-semibold text-sm transition-colors cursor-pointer"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }

    return self.props.children;
  }
}
