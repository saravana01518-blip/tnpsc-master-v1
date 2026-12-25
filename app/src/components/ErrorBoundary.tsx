import { Component, type ErrorInfo, type ReactNode } from 'react';
import { cardStyle, PrimaryButton, txt } from './ui';
import { getStoredLang } from '../theme';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

function formatFriendlyError(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed && parsed.error) {
      if (parsed.error.toLowerCase().includes('permission')) {
        return `Access denied while running ${parsed.operationType ?? 'database'} on ${parsed.path ?? 'Cloud Firestore'}.`;
      }
      return parsed.error;
    }
  } catch {
    // Plain error string
  }
  return raw || 'An unexpected application error occurred.';
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = {
    hasError: false,
    message: ''
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: formatFriendlyError(error.message)
    };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught error:', error, info);
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = getStoredLang();
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          padding: 20,
          background: 'var(--tm-page-bg)'
        }}
      >
        <div style={{ ...cardStyle, maxWidth: 420, width: '100%', textAlign: 'center' }}>
          <div style={txt(lang, 18, 700, 'var(--tm-navy-ink)')}>
            {lang === 'ta' ? 'ஏதோ தவறு ஏற்பட்டுள்ளது' : 'Something went wrong'}
          </div>
          <div
            style={txt(lang, 13, 400, 'var(--tm-muted1)', {
              marginTop: 8,
              marginBottom: 16,
              lineHeight: 1.5
            })}
          >
            {this.state.message}
          </div>
          <PrimaryButton
            lang={lang}
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.reload();
            }}
          >
            {lang === 'ta' ? 'மீண்டும் ஏற்றவும்' : 'Reload app'}
          </PrimaryButton>
        </div>
      </div>
    );
  }
}
