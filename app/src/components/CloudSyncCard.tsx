import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, type User as FirebaseUser } from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, formatGoogleAuthError, googleProvider } from '../firebase';
import {
  ensureFirebaseUserProfile,
  getFirebaseCatalogStatus,
  isFirebaseAdminUser,
  loadCatalogToFirestore,
  type CatalogStatus
} from '../firestoreService';
import { fontFor, type Lang } from '../i18n';
import { GREEN } from '../theme';
import { cardStyle, ErrorNote, Icon, PrimaryButton, OutlineButton, txt } from './ui';

interface CloudSyncCardProps {
  lang: Lang;
  onSynced?: (status: CatalogStatus) => void;
}

export function CloudSyncCard({ lang, onSynced }: CloudSyncCardProps) {
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [isAdmin, setIsAdmin] = useState(false);
  const [status, setStatus] = useState<CatalogStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [progress, setProgress] = useState<{ written: number; total: number; stage: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFbUser(u);
      setError(null);
      setPopupBlocked(false);
      if (!u) {
        setIsAdmin(false);
        setStatus(null);
        return;
      }
      setLoadingStatus(true);
      try {
        const [adminFlag, catStatus] = await Promise.all([
          isFirebaseAdminUser(u),
          getFirebaseCatalogStatus()
        ]);
        setIsAdmin(adminFlag);
        setStatus(catStatus);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoadingStatus(false);
      }
    });
    return unsub;
  }, []);

  async function handleLoadData() {
    if (seeding) return;
    setSeeding(true);
    setError(null);
    setPopupBlocked(false);
    setSuccessMsg(null);
    setProgress({ written: 0, total: 459, stage: 'Preparing data…' });
    try {
      const result = await loadCatalogToFirestore((written, total, stage) => {
        setProgress({ written, total, stage });
      });
      setStatus(result);
      setSuccessMsg(
        `Loaded ${result.examCount} exams, ${result.subjectCount} subjects, ${result.topicCount} topics, and ${result.questionCount} questions into Firestore DB.`
      );
      onSynced?.(result);
    } catch (err) {
      let msg = err instanceof Error ? err.message : String(err);
      try {
        const parsed = JSON.parse(msg) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {
        // plain text
      }
      setError(msg);
    } finally {
      setSeeding(false);
    }
  }

  async function connectGoogle() {
    if (connecting) return;
    setConnecting(true);
    setError(null);
    setPopupBlocked(false);
    setSuccessMsg(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureFirebaseUserProfile(cred.user);
      const [adminFlag, catStatus] = await Promise.all([
        isFirebaseAdminUser(cred.user),
        getFirebaseCatalogStatus()
      ]);
      setIsAdmin(adminFlag);
      setStatus(catStatus);
      if (adminFlag && (!catStatus?.seeded || catStatus.questionCount < 414)) {
        await handleLoadData();
      }
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      setError(formatted.message);
      setPopupBlocked(formatted.popupBlocked);
    } finally {
      setConnecting(false);
    }
  }

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'var(--tm-chip-bg)',
              color: 'var(--tm-navy-ink)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flex: 'none'
            }}
          >
            <Icon
              path="M4 7v10c0 2.2 3.6 4 8 4s8-1.8 8-4V7M4 7c0 2.2 3.6 4 8 4s8-1.8 8-4M4 7c0-2.2 3.6-4 8-4s8 1.8 8 4m0 5c0 2.2-3.6 4-8 4s-8-1.8-8-4"
              size={18}
              stroke="currentColor"
              width={1.8}
            />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={txt(lang, 15, 700, 'var(--tm-navy-ink)')}>
              {lang === 'ta' ? 'Firestore மேகக்கணி தரவுத்தளம்' : 'Cloud Firestore Database'}
            </div>
            <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 1 })}>
              {fbUser ? fbUser.email : 'Connect Google account to load & sync database'}
            </div>
          </div>
        </div>
        {fbUser && (
          <span
            style={{
              fontFamily: fontFor('en'),
              fontSize: 11,
              fontWeight: 700,
              padding: '3px 8px',
              borderRadius: 999,
              background: 'rgba(31, 138, 91, 0.14)',
              color: GREEN,
              flex: 'none'
            }}
          >
            Connected
          </span>
        )}
      </div>

      {error && (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <ErrorNote lang={lang}>{error}</ErrorNote>
          {popupBlocked && typeof window !== 'undefined' && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              style={txt(lang, 12, 600, 'var(--tm-navy-ink)', { textDecoration: 'underline' })}
            >
              Open web app in a new tab
            </a>
          )}
        </div>
      )}

      {successMsg && (
        <div
          style={{
            marginTop: 12,
            padding: '10px 12px',
            borderRadius: 12,
            background: 'rgba(31, 138, 91, 0.12)',
            border: '1px solid rgba(31, 138, 91, 0.3)',
            ...txt(lang, 13, 500, GREEN, { lineHeight: 1.45 })
          }}
        >
          {successMsg}
        </div>
      )}

      {!fbUser ? (
        <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={txt(lang, 13, 400, 'var(--tm-muted1)', { lineHeight: 1.5 })}>
            Sign in with your Google account ({BOOTSTRAPPED_ADMIN_EMAIL} for admin catalog loading) to store exams, syllabus units, 414 bilingual questions, and quiz history in Firestore.
          </div>
          <OutlineButton lang={lang} onClick={() => void connectGoogle()} disabled={connecting}>
            {connecting ? 'Connecting…' : 'Connect Google Account'}
          </OutlineButton>
        </div>
      ) : (
        <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {loadingStatus ? (
            <div style={txt(lang, 13, 400, 'var(--tm-muted2)')}>Checking database status…</div>
          ) : status?.seeded ? (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: 'var(--tm-field-bg)',
                border: '1px solid var(--tm-card-border)'
              }}
            >
              <div style={txt(lang, 13, 600, 'var(--tm-text)')}>
                Synced: {status.examCount} exams · {status.subjectCount} subjects · {status.topicCount} topics ·{' '}
                {status.questionCount} questions
              </div>
              {status.updatedAt && (
                <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 3 })}>
                  Source: {status.sourceLabel} · Updated {new Date(status.updatedAt).toLocaleString()}
                </div>
              )}
            </div>
          ) : (
            <div style={txt(lang, 13, 400, 'var(--tm-muted1)', { lineHeight: 1.45 })}>
              {isAdmin
                ? 'Database catalog is not yet loaded in Firestore. Load all 3 exams, 9 subjects, 32 topics, and 414 questions (including APPGR-II/2025 & CCSE2-2AE/2026).'
                : 'Your profile, preferences, and quiz attempts sync automatically to Cloud Firestore.'}
            </div>
          )}

          {progress && seeding && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={txt(lang, 12, 600, 'var(--tm-navy-ink)')}>{progress.stage}</div>
              <div
                style={{
                  height: 7,
                  borderRadius: 999,
                  background: 'var(--tm-chip-bg)',
                  overflow: 'hidden'
                }}
              >
                <div
                  style={{
                    height: 7,
                    borderRadius: 999,
                    background: 'var(--tm-navy-ink)',
                    width: `${Math.min(100, Math.round((progress.written / Math.max(1, progress.total)) * 100))}%`,
                    transition: 'width 180ms ease'
                  }}
                />
              </div>
            </div>
          )}

          {isAdmin && (
            <PrimaryButton lang={lang} onClick={() => void handleLoadData()} disabled={seeding}>
              {seeding
                ? 'Loading Data to Firestore DB…'
                : status?.seeded
                  ? status.questionCount < 414
                    ? 'Sync Updated Catalog to Firestore DB (414 Questions)'
                    : 'Re-sync All Data to Firestore DB (414 Questions)'
                  : 'Load All Data to Firestore DB (414 Questions)'}
            </PrimaryButton>
          )}
        </div>
      )}
    </div>
  );
}
