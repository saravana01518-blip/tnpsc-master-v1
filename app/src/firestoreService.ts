import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import type {
  AdminMetrics,
  AdminQuestion,
  AdminQuestionInput,
  AdminQuestionPage,
  AdminReports,
  AdminUser,
  AdminUserPage,
  Exam,
  LanguageMode,
  Preferences,
  QuizResult,
  RecentAttempt,
  Stats,
  Subject,
  Unit,
  User
} from './api';
import { getStoredDark, getStoredLang } from './theme';

export interface CatalogStatus {
  seeded: boolean;
  examCount: number;
  subjectCount: number;
  topicCount: number;
  questionCount: number;
  sourceLabel: string;
  updatedAt: string | null;
}

export interface CatalogExportPayload {
  exams: {
    id: string;
    num: string;
    en: string;
    ta: string;
    order: number;
    isActive: boolean;
  }[];
  subjects: {
    id: string;
    en: string;
    ta: string;
    path: string;
    examIds: string[];
    order: number;
    questionCount: number;
    pyqCount: number;
    isActive: boolean;
  }[];
  topics: {
    id: number;
    subjectId: string;
    unitIndex: number;
    unitEn: string;
    unitTa: string;
    en: string;
    ta: string;
    questionCount: number;
    pyqCount: number;
    isActive: boolean;
  }[];
  questions: {
    id: number;
    code: string;
    topicId: number;
    subjectId: string;
    difficulty: 'EASY' | 'MEDIUM' | 'HARD';
    en: string;
    ta: string;
    options: { id: number; en: string; ta: string; isCorrect: boolean }[];
    expEn: string | null;
    expTa: string | null;
    memoryTipEn: string | null;
    memoryTipTa: string | null;
    samacheerRef: string | null;
    pyqYear: number | null;
    isActive: boolean;
    flagCount: number;
  }[];
}

function timestampToIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function isFirebaseAdminUser(firebaseUser: FirebaseUser): Promise<boolean> {
  if (!firebaseUser.emailVerified) return false;
  if ((firebaseUser.email ?? '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', firebaseUser.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admins/${firebaseUser.uid}`, auth);
  }
}

export async function ensureFirebaseUserProfile(firebaseUser: FirebaseUser): Promise<{
  user: User;
  preferences: Preferences;
  stats: Stats;
}> {
  const uid = firebaseUser.uid;
  const isAdmin = await isFirebaseAdminUser(firebaseUser);
  const profileRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'info');

  let profileSnap;
  try {
    profileSnap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`, auth);
  }

  const displayName = (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Aspirant').slice(0, 120);
  const email = (firebaseUser.email || `${uid}@tnpscmaster.local`).slice(0, 200);

  if (!profileSnap.exists()) {
    const defaultLang: LanguageMode = getStoredLang() === 'ta' ? 'TA' : 'EN';
    const defaultDark = getStoredDark();

    const batch = writeBatch(db);
    batch.set(profileRef, {
      uid,
      displayLabel: displayName,
      targetExamId: isAdmin ? 'g2' : 'g4',
      languageMode: defaultLang,
      timerDefault: true,
      defaultQuestionCount: 10,
      revealAfterAnswer: true,
      darkMode: defaultDark,
      streakDays: 0,
      quizzesDone: 0,
      totalQuestionsAttempted: 0,
      totalCorrect: 0,
      lastActiveDate: null,
      missedQuestionIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    batch.set(privateRef, {
      uid,
      fullName: displayName,
      email,
      mobile: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`, auth);
    }

    return {
      user: {
        id: uid,
        fullName: displayName,
        email,
        mobile: '',
        targetExamId: isAdmin ? 'g2' : 'g4',
        createdAt: new Date().toISOString(),
        role: isAdmin ? 'ADMIN' : 'LEARNER'
      },
      preferences: {
        languageMode: defaultLang,
        timerDefault: true,
        defaultQuestionCount: 10,
        revealAfterAnswer: true,
        darkMode: defaultDark
      },
      stats: {
        streakDays: 0,
        quizzesDone: 0,
        totalQuestionsAttempted: 0,
        totalCorrect: 0,
        lastActiveDate: null,
        accuracyPct: 0,
        revisionCount: 0
      }
    };
  }

  let privateSnap;
  try {
    privateSnap = await getDoc(privateRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/info`, auth);
  }

  const data = profileSnap.data();
  const pData = privateSnap.exists() ? privateSnap.data() : null;
  const totalAttempted = Number(data.totalQuestionsAttempted ?? 0);
  const totalCorrect = Number(data.totalCorrect ?? 0);
  const missed = Array.isArray(data.missedQuestionIds) ? data.missedQuestionIds : [];

  return {
    user: {
      id: uid,
      fullName: String(pData?.fullName || data.displayLabel || displayName),
      email: String(pData?.email || email),
      mobile: pData?.mobile ? String(pData.mobile) : '',
      targetExamId: typeof data.targetExamId === 'string' ? data.targetExamId : 'g4',
      createdAt: timestampToIso(data.createdAt),
      role: isAdmin ? 'ADMIN' : 'LEARNER'
    },
    preferences: {
      languageMode: (data.languageMode as LanguageMode) || 'EN',
      timerDefault: Boolean(data.timerDefault ?? true),
      defaultQuestionCount: Number(data.defaultQuestionCount ?? 10),
      revealAfterAnswer: Boolean(data.revealAfterAnswer ?? true),
      darkMode: Boolean(data.darkMode ?? false)
    },
    stats: {
      streakDays: Number(data.streakDays ?? 0),
      quizzesDone: Number(data.quizzesDone ?? 0),
      totalQuestionsAttempted: totalAttempted,
      totalCorrect,
      lastActiveDate: typeof data.lastActiveDate === 'string' ? data.lastActiveDate : null,
      accuracyPct: totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0,
      revisionCount: missed.length
    }
  };
}

export async function getFirebaseCatalogStatus(): Promise<CatalogStatus | null> {
  if (!auth.currentUser) return null;
  try {
    const snap = await getDoc(doc(db, 'meta', 'catalogStatus'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      seeded: Boolean(d.seeded),
      examCount: Number(d.examCount ?? 0),
      subjectCount: Number(d.subjectCount ?? 0),
      topicCount: Number(d.topicCount ?? 0),
      questionCount: Number(d.questionCount ?? 0),
      sourceLabel: String(d.sourceLabel ?? ''),
      updatedAt: d.updatedAt ? timestampToIso(d.updatedAt) : null
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'meta/catalogStatus', auth);
  }
}

export async function loadCatalogToFirestore(
  onProgress?: (written: number, total: number, stage: string) => void
): Promise<CatalogStatus> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    throw new Error('Please sign in with Google first to load data into Firestore.');
  }

  const res = await fetch('/api/catalog/export');
  if (!res.ok) {
    throw new Error(`Failed to read catalog export (${res.status}).`);
  }
  const catalog = (await res.json()) as CatalogExportPayload;

  const totalDocs =
    catalog.exams.length +
    catalog.subjects.length +
    catalog.topics.length +
    catalog.questions.length +
    1;

  onProgress?.(0, totalDocs, 'Checking existing Firestore records…');

  // Inspect existing docs so updates preserve immutable createdAt timestamps
  const existingCreatedMap = new Map<string, Timestamp>();
  for (const colName of ['exams', 'subjects', 'topics', 'questions']) {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(1000)));
      snap.forEach((docSnap) => {
        const ts = docSnap.data()?.createdAt;
        if (ts) existingCreatedMap.set(`${colName}/${docSnap.id}`, ts as Timestamp);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName, auth);
    }
  }

  let existingMetaCreatedAt: Timestamp | null = null;
  try {
    const metaSnap = await getDoc(doc(db, 'meta', 'catalogStatus'));
    if (metaSnap.exists()) {
      existingMetaCreatedAt = (metaSnap.data()?.createdAt as Timestamp) ?? null;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'meta/catalogStatus', auth);
  }

  let written = 0;

  // Stage 1: Write exams & subjects first so parent subject existence checks pass for topics & questions
  const stage1Batch = writeBatch(db);
  for (const ex of catalog.exams) {
    const key = `exams/${ex.id}`;
    stage1Batch.set(doc(db, 'exams', ex.id), {
      id: ex.id.slice(0, 32),
      num: ex.num.slice(0, 16),
      en: ex.en.slice(0, 120),
      ta: ex.ta.slice(0, 200),
      order: ex.order,
      isActive: true,
      createdAt: existingCreatedMap.get(key) ?? serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }
  for (const sub of catalog.subjects) {
    const key = `subjects/${sub.id}`;
    stage1Batch.set(doc(db, 'subjects', sub.id), {
      id: sub.id.slice(0, 32),
      en: sub.en.slice(0, 140),
      ta: sub.ta.slice(0, 240),
      path: sub.path.slice(0, 400),
      examIds: sub.examIds.slice(0, 10),
      order: sub.order,
      questionCount: sub.questionCount,
      pyqCount: sub.pyqCount,
      isActive: true,
      createdAt: existingCreatedMap.get(key) ?? serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  try {
    await stage1Batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'exams,subjects', auth);
  }
  written += catalog.exams.length + catalog.subjects.length;
  onProgress?.(written, totalDocs, 'Loaded exams & subjects…');

  // Stage 2: Write topics + questions in bounded batches of 80 writes
  const pendingItems: Array<{ path: string; ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];

  for (const topic of catalog.topics) {
    const docId = String(topic.id);
    const key = `topics/${docId}`;
    pendingItems.push({
      path: key,
      ref: doc(db, 'topics', docId),
      data: {
        id: topic.id,
        subjectId: topic.subjectId.slice(0, 32),
        unitIndex: topic.unitIndex,
        unitEn: topic.unitEn.slice(0, 160),
        unitTa: topic.unitTa.slice(0, 260),
        en: topic.en.slice(0, 180),
        ta: topic.ta.slice(0, 300),
        questionCount: topic.questionCount,
        pyqCount: topic.pyqCount,
        isActive: true,
        createdAt: existingCreatedMap.get(key) ?? serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    });
  }

  for (const q of catalog.questions) {
    const docId = String(q.id);
    const key = `questions/${docId}`;
    pendingItems.push({
      path: key,
      ref: doc(db, 'questions', docId),
      data: {
        id: q.id,
        code: q.code.slice(0, 40),
        topicId: q.topicId,
        subjectId: q.subjectId.slice(0, 32),
        difficulty: q.difficulty,
        en: q.en.slice(0, 4000),
        ta: q.ta.slice(0, 6000),
        options: q.options.slice(0, 6).map((o) => ({
          id: o.id,
          en: String(o.en).slice(0, 1000),
          ta: String(o.ta).slice(0, 1500),
          isCorrect: Boolean(o.isCorrect)
        })),
        expEn: q.expEn ? q.expEn.slice(0, 4000) : null,
        expTa: q.expTa ? q.expTa.slice(0, 6000) : null,
        memoryTipEn: q.memoryTipEn ? q.memoryTipEn.slice(0, 1000) : null,
        memoryTipTa: q.memoryTipTa ? q.memoryTipTa.slice(0, 1500) : null,
        samacheerRef: q.samacheerRef ? q.samacheerRef.slice(0, 300) : null,
        pyqYear: q.pyqYear ?? null,
        isActive: true,
        flagCount: q.flagCount ?? 0,
        createdAt: existingCreatedMap.get(key) ?? serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    });
  }

  const CHUNK_SIZE = 80;
  for (let i = 0; i < pendingItems.length; i += CHUNK_SIZE) {
    const chunk = pendingItems.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.set(item.ref, item.data);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, chunk[0]?.path ?? 'questions', auth);
    }
    written += chunk.length;
    onProgress?.(written, totalDocs, `Loading topics & questions (${written}/${totalDocs})…`);
  }

  // Stage 3: Write sentinel catalog metadata document
  try {
    await setDoc(doc(db, 'meta', 'catalogStatus'), {
      seeded: true,
      examCount: catalog.exams.length,
      subjectCount: catalog.subjects.length,
      topicCount: catalog.topics.length,
      questionCount: catalog.questions.length,
      sourceLabel: 'TNPSC Master + APPGR-II/2025 + CCSE2-2026',
      seededByUid: fbUser.uid,
      createdAt: existingMetaCreatedAt ?? serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/catalogStatus', auth);
  }
  written += 1;
  onProgress?.(written, totalDocs, 'Catalog loaded into Firestore DB');

  return {
    seeded: true,
    examCount: catalog.exams.length,
    subjectCount: catalog.subjects.length,
    topicCount: catalog.topics.length,
    questionCount: catalog.questions.length,
    sourceLabel: 'TNPSC Master + APPGR-II/2025 + CCSE2-2026',
    updatedAt: new Date().toISOString()
  };
}

export async function loadPreferencesFromFirestore(uid: string): Promise<Preferences> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) {
      return {
        languageMode: getStoredLang() === 'ta' ? 'TA' : 'EN',
        timerDefault: true,
        defaultQuestionCount: 10,
        revealAfterAnswer: true,
        darkMode: getStoredDark()
      };
    }
    const d = snap.data();
    return {
      languageMode: (d.languageMode as LanguageMode) || 'EN',
      timerDefault: Boolean(d.timerDefault ?? true),
      defaultQuestionCount: Number(d.defaultQuestionCount ?? 10),
      revealAfterAnswer: Boolean(d.revealAfterAnswer ?? true),
      darkMode: Boolean(d.darkMode ?? false)
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`, auth);
  }
}

export async function savePreferencesToFirestore(
  uid: string,
  patch: Partial<Preferences> & { targetExamId?: string }
): Promise<Preferences> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.languageMode === 'EN' || patch.languageMode === 'TA' || patch.languageMode === 'BOTH') {
    payload.languageMode = patch.languageMode;
  }
  if (typeof patch.timerDefault === 'boolean') payload.timerDefault = patch.timerDefault;
  if (typeof patch.revealAfterAnswer === 'boolean') payload.revealAfterAnswer = patch.revealAfterAnswer;
  if (typeof patch.darkMode === 'boolean') payload.darkMode = patch.darkMode;
  if (
    typeof patch.defaultQuestionCount === 'number' &&
    Number.isInteger(patch.defaultQuestionCount) &&
    patch.defaultQuestionCount >= 1 &&
    patch.defaultQuestionCount <= 200
  ) {
    payload.defaultQuestionCount = patch.defaultQuestionCount;
  }
  if (typeof patch.targetExamId === 'string' && patch.targetExamId.length > 0) {
    payload.targetExamId = patch.targetExamId.slice(0, 32);
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`, auth);
  }
  return loadPreferencesFromFirestore(uid);
}

export async function loadStatsFromFirestore(uid: string): Promise<Stats> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) {
      return {
        streakDays: 0,
        quizzesDone: 0,
        totalQuestionsAttempted: 0,
        totalCorrect: 0,
        lastActiveDate: null,
        accuracyPct: 0,
        revisionCount: 0
      };
    }
    const d = snap.data();
    const totalAttempted = Number(d.totalQuestionsAttempted ?? 0);
    const totalCorrect = Number(d.totalCorrect ?? 0);
    const missed = Array.isArray(d.missedQuestionIds) ? d.missedQuestionIds : [];
    return {
      streakDays: Number(d.streakDays ?? 0),
      quizzesDone: Number(d.quizzesDone ?? 0),
      totalQuestionsAttempted: totalAttempted,
      totalCorrect,
      lastActiveDate: typeof d.lastActiveDate === 'string' ? d.lastActiveDate : null,
      accuracyPct: totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0,
      revisionCount: missed.length
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`, auth);
  }
}

export async function loadRecentAttemptsFromFirestore(uid: string, count = 5): Promise<RecentAttempt[]> {
  try {
    const q = query(
      collection(db, 'users', uid, 'attempts'),
      orderBy('createdAt', 'desc'),
      limit(Math.min(Math.max(count, 1), 50))
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        sessionId: String(d.sessionId ?? docSnap.id),
        quizType: d.quizType,
        total: Number(d.total ?? 0),
        correct: Number(d.correct ?? 0),
        pct: Number(d.accuracyPct ?? 0),
        timeTakenSecs: Number(d.timeTakenSecs ?? 0),
        createdAt: timestampToIso(d.createdAt),
        examEn: String(d.examEn ?? 'TNPSC'),
        examTa: String(d.examTa ?? 'டிஎன்பிஎஸ்சி'),
        subjectEn: d.subjectEn ? String(d.subjectEn) : null,
        subjectTa: d.subjectTa ? String(d.subjectTa) : null,
        topicEn: d.topicEn ? String(d.topicEn) : null,
        topicTa: d.topicTa ? String(d.topicTa) : null
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/attempts`, auth);
  }
}

export async function saveAttemptToFirestore(uid: string, result: QuizResult): Promise<void> {
  if (!result.sessionId || result.total < 1) return;

  const userRef = doc(db, 'users', uid);
  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`, auth);
  }
  if (!userSnap.exists()) return;

  let examEn = 'TNPSC';
  let examTa = 'டிஎன்பிஎஸ்சி';
  let subjectEn: string | null = null;
  let subjectTa: string | null = null;
  let topicEn: string | null = null;
  let topicTa: string | null = null;

  try {
    const exSnap = await getDoc(doc(db, 'exams', result.examId));
    if (exSnap.exists()) {
      examEn = String(exSnap.data().en ?? examEn);
      examTa = String(exSnap.data().ta ?? examTa);
    }
    if (result.subjectId) {
      const subSnap = await getDoc(doc(db, 'subjects', result.subjectId));
      if (subSnap.exists()) {
        subjectEn = String(subSnap.data().en ?? '');
        subjectTa = String(subSnap.data().ta ?? '');
      }
    }
    if (result.topicId !== null && result.topicId !== undefined) {
      const topSnap = await getDoc(doc(db, 'topics', String(result.topicId)));
      if (topSnap.exists()) {
        topicEn = String(topSnap.data().en ?? '');
        topicTa = String(topSnap.data().ta ?? '');
      } else if (result.topics[0]) {
        topicEn = result.topics[0].en;
        topicTa = result.topics[0].ta;
      }
    }
  } catch {
    // Non-fatal fallback if catalog is not yet loaded in Firestore
  }

  const uData = userSnap.data();
  const todayIso = new Date().toISOString();
  const todayDay = todayIso.slice(0, 10);
  const lastDay = typeof uData.lastActiveDate === 'string' ? uData.lastActiveDate.slice(0, 10) : null;
  const nextStreak = lastDay === todayDay ? Number(uData.streakDays ?? 1) : Number(uData.streakDays ?? 0) + 1;

  const missedSet = new Set<number>(
    Array.isArray(uData.missedQuestionIds)
      ? uData.missedQuestionIds.filter((x: unknown): x is number => typeof x === 'number' && Number.isInteger(x))
      : []
  );
  for (const item of result.review) {
    if (item.selectedOptionId !== null) {
      if (item.isCorrect) missedSet.delete(item.id);
      else missedSet.add(item.id);
    }
  }

  const answeredInQuiz = result.correct + result.wrong;
  const batch = writeBatch(db);

  batch.set(doc(db, 'users', uid, 'attempts', result.sessionId), {
    sessionId: result.sessionId,
    userId: uid,
    examId: result.examId.slice(0, 32),
    subjectId: result.subjectId ? result.subjectId.slice(0, 32) : null,
    topicId: result.topicId ?? null,
    quizType: result.quizType,
    total: result.total,
    correct: result.correct,
    wrong: result.wrong,
    skipped: result.skipped,
    accuracyPct: result.accuracyPct,
    timeTakenSecs: Math.min(Math.max(0, Math.round(result.timeTakenSecs)), 86400),
    status: 'COMPLETED',
    examEn: examEn.slice(0, 120),
    examTa: examTa.slice(0, 200),
    subjectEn: subjectEn ? subjectEn.slice(0, 140) : null,
    subjectTa: subjectTa ? subjectTa.slice(0, 240) : null,
    topicEn: topicEn ? topicEn.slice(0, 180) : null,
    topicTa: topicTa ? topicTa.slice(0, 300) : null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  batch.update(userRef, {
    streakDays: nextStreak,
    quizzesDone: Number(uData.quizzesDone ?? 0) + 1,
    totalQuestionsAttempted: Number(uData.totalQuestionsAttempted ?? 0) + answeredInQuiz,
    totalCorrect: Number(uData.totalCorrect ?? 0) + result.correct,
    lastActiveDate: todayIso,
    missedQuestionIds: Array.from(missedSet).slice(-200),
    updatedAt: serverTimestamp()
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/attempts/${result.sessionId}`, auth);
  }
}

export async function deleteAttemptFromFirestore(uid: string, sessionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'attempts', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/attempts/${sessionId}`, auth);
  }
}

export async function fetchExamsFromFirestore(uid: string): Promise<Exam[]> {
  try {
    const [examSnap, attemptSnap] = await Promise.all([
      getDocs(query(collection(db, 'exams'), where('isActive', '==', true), limit(50))),
      getDocs(query(collection(db, 'users', uid, 'attempts'), limit(200)))
    ]);

    const attempts = attemptSnap.docs.map((d) => d.data());
    return examSnap.docs
      .map((d) => d.data())
      .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0))
      .map((ex) => {
        const exAttempts = attempts.filter((a) => a.examId === ex.id);
        const totalQ = exAttempts.reduce((sum, a) => sum + Number(a.total ?? 0), 0);
        const totalC = exAttempts.reduce((sum, a) => sum + Number(a.correct ?? 0), 0);
        return {
          id: String(ex.id),
          num: String(ex.num),
          en: String(ex.en),
          ta: String(ex.ta),
          quizzes: exAttempts.length,
          pct: totalQ > 0 ? Math.round((totalC / totalQ) * 100) : 0
        };
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'exams', auth);
  }
}

export async function fetchSubjectsFromFirestore(uid: string, examId: string): Promise<Subject[]> {
  try {
    const [subSnap, attemptSnap] = await Promise.all([
      getDocs(query(collection(db, 'subjects'), where('isActive', '==', true), limit(50))),
      getDocs(query(collection(db, 'users', uid, 'attempts'), limit(200)))
    ]);

    const attempts = attemptSnap.docs.map((d) => d.data());
    return subSnap.docs
      .map((d) => d.data())
      .filter((s) => Array.isArray(s.examIds) && s.examIds.includes(examId))
      .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0))
      .map((s) => {
        const subAttempts = attempts.filter((a) => a.subjectId === s.id);
        const totalQ = subAttempts.reduce((sum, a) => sum + Number(a.total ?? 0), 0);
        const totalC = subAttempts.reduce((sum, a) => sum + Number(a.correct ?? 0), 0);
        return {
          id: String(s.id),
          en: String(s.en),
          ta: String(s.ta),
          path: s.path ? String(s.path) : null,
          q: Number(s.questionCount ?? 0),
          pct: totalQ > 0 ? Math.round((totalC / totalQ) * 100) : 0,
          pyq: Number(s.pyqCount ?? 0)
        };
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subjects', auth);
  }
}

export async function fetchUnitsFromFirestore(subjectId: string): Promise<Unit[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'topics'),
        where('isActive', '==', true),
        where('subjectId', '==', subjectId),
        limit(100)
      )
    );

    const unitMap = new Map<number, Unit>();
    for (const docSnap of snap.docs) {
      const t = docSnap.data();
      const unitIndex = Number(t.unitIndex ?? 1);
      const existing = unitMap.get(unitIndex) ?? {
        index: unitIndex,
        en: String(t.unitEn),
        ta: String(t.unitTa),
        topics: []
      };
      existing.topics.push({
        id: Number(t.id),
        en: String(t.en),
        ta: String(t.ta),
        q: Number(t.questionCount ?? 0),
        pyq: Number(t.pyqCount ?? 0)
      });
      unitMap.set(unitIndex, existing);
    }

    return Array.from(unitMap.values())
      .sort((a, b) => a.index - b.index)
      .map((u) => ({
        ...u,
        topics: u.topics.sort((a, b) => a.id - b.id)
      }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'topics', auth);
  }
}

// ---------------------------------------------------------------------------
// Firestore Admin Operations (when signed in via Google as Admin)
// ---------------------------------------------------------------------------

export async function fetchFirestoreAdminMetrics(): Promise<AdminMetrics> {
  try {
    const [qSnap, uSnap] = await Promise.all([
      getDocs(query(collection(db, 'questions'), limit(1000))),
      getDocs(query(collection(db, 'users'), limit(200)))
    ]);
    const activeQs = qSnap.docs.map((d) => d.data()).filter((q) => q.isActive !== false);
    const noExplanation = activeQs.filter((q) => !q.expEn).length;
    const today = new Date().toISOString().slice(0, 10);
    const activeUsers = uSnap.docs.map((d) => d.data());
    const attemptsToday = activeUsers.filter(
      (u) => typeof u.lastActiveDate === 'string' && u.lastActiveDate.slice(0, 10) === today
    ).length;

    return {
      questions: activeQs.length,
      users: activeUsers.length,
      attemptsToday,
      flagged: 0,
      noExplanation
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'questions', auth);
  }
}

export async function fetchFirestoreAdminQuestions(
  opts: { search?: string; subjectId?: string; page?: number; pageSize?: number } = {}
): Promise<AdminQuestionPage> {
  try {
    const [qSnap, tSnap, sSnap] = await Promise.all([
      getDocs(query(collection(db, 'questions'), limit(1000))),
      getDocs(query(collection(db, 'topics'), limit(150))),
      getDocs(query(collection(db, 'subjects'), limit(50)))
    ]);

    const topicMap = new Map<number, string>();
    tSnap.forEach((d) => topicMap.set(Number(d.data().id), String(d.data().en ?? '')));

    const subjectMap = new Map<string, string>();
    sSnap.forEach((d) => subjectMap.set(String(d.data().id), String(d.data().en ?? '')));

    let list = qSnap.docs.map((d) => d.data());
    if (opts.subjectId) {
      list = list.filter((q) => q.subjectId === opts.subjectId);
    }
    const term = (opts.search ?? '').trim().toLowerCase();
    if (term) {
      list = list.filter(
        (q) =>
          String(q.en ?? '').toLowerCase().includes(term) ||
          String(q.ta ?? '').toLowerCase().includes(term) ||
          String(q.code ?? '').toLowerCase().includes(term) ||
          `#q-${q.id}` === term
      );
    }

    list.sort((a, b) => Number(a.id) - Number(b.id));
    const page = opts.page ?? 0;
    const pageSize = opts.pageSize ?? 20;
    const paged = list.slice(page * pageSize, (page + 1) * pageSize);

    return {
      total: list.length,
      page,
      pageSize,
      questions: paged.map((q) => ({
        id: Number(q.id),
        code: String(q.code),
        en: String(q.en),
        ta: String(q.ta),
        topicId: Number(q.topicId),
        topic: topicMap.get(Number(q.topicId)) ?? null,
        subjectId: q.subjectId ? String(q.subjectId) : null,
        subject: q.subjectId ? subjectMap.get(String(q.subjectId)) ?? null : null,
        optionCount: Array.isArray(q.options) ? q.options.length : 0,
        difficulty: q.difficulty,
        pyqYear: typeof q.pyqYear === 'number' ? q.pyqYear : null,
        isActive: Boolean(q.isActive ?? true),
        flagCount: Number(q.flagCount ?? 0)
      }))
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'questions', auth);
  }
}

export async function fetchFirestoreAdminQuestion(id: number): Promise<AdminQuestion> {
  try {
    const qSnap = await getDoc(doc(db, 'questions', String(id)));
    if (!qSnap.exists()) {
      throw new Error(`Question #${id} not found in Firestore`);
    }
    const q = qSnap.data();
    return {
      id: Number(q.id),
      code: String(q.code),
      en: String(q.en),
      ta: String(q.ta),
      topicId: Number(q.topicId),
      topic: null,
      subjectId: q.subjectId ? String(q.subjectId) : null,
      subject: null,
      optionCount: Array.isArray(q.options) ? q.options.length : 0,
      difficulty: q.difficulty,
      pyqYear: typeof q.pyqYear === 'number' ? q.pyqYear : null,
      isActive: Boolean(q.isActive ?? true),
      flagCount: Number(q.flagCount ?? 0),
      explanationEn: q.expEn ? String(q.expEn) : null,
      explanationTa: q.expTa ? String(q.expTa) : null,
      memoryTipEn: q.memoryTipEn ? String(q.memoryTipEn) : null,
      memoryTipTa: q.memoryTipTa ? String(q.memoryTipTa) : null,
      samacheerRef: q.samacheerRef ? String(q.samacheerRef) : null,
      options: Array.isArray(q.options)
        ? q.options.map((o: { id?: number; en: string; ta: string; isCorrect: boolean }) => ({
            id: o.id,
            en: String(o.en),
            ta: String(o.ta),
            isCorrect: Boolean(o.isCorrect)
          }))
        : []
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `questions/${id}`, auth);
  }
}

export async function syncQuestionToFirestore(question: {
  id: number;
  code: string;
  topicId: number;
  subjectId: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  en: string;
  ta: string;
  options: { id?: number; en: string; ta: string; isCorrect: boolean }[];
  explanationEn?: string | null;
  explanationTa?: string | null;
  memoryTipEn?: string | null;
  memoryTipTa?: string | null;
  samacheerRef?: string | null;
  pyqYear?: number | null;
  isActive?: boolean;
}): Promise<void> {
  if (!auth.currentUser) return;
  const ref = doc(db, 'questions', String(question.id));
  let existingCreatedAt: Timestamp | null = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) existingCreatedAt = (snap.data()?.createdAt as Timestamp) ?? null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `questions/${question.id}`, auth);
  }

  try {
    await setDoc(ref, {
      id: question.id,
      code: question.code.slice(0, 40),
      topicId: question.topicId,
      subjectId: question.subjectId.slice(0, 32),
      difficulty: question.difficulty,
      en: question.en.slice(0, 4000),
      ta: question.ta.slice(0, 6000),
      options: question.options.slice(0, 6).map((o, idx) => ({
        id: o.id ?? question.id * 10 + idx + 1,
        en: o.en.slice(0, 1000),
        ta: o.ta.slice(0, 1500),
        isCorrect: Boolean(o.isCorrect)
      })),
      expEn: question.explanationEn ? question.explanationEn.slice(0, 4000) : null,
      expTa: question.explanationTa ? question.explanationTa.slice(0, 6000) : null,
      memoryTipEn: question.memoryTipEn ? question.memoryTipEn.slice(0, 1000) : null,
      memoryTipTa: question.memoryTipTa ? question.memoryTipTa.slice(0, 1500) : null,
      samacheerRef: question.samacheerRef ? question.samacheerRef.slice(0, 300) : null,
      pyqYear: question.pyqYear ?? null,
      isActive: question.isActive ?? true,
      flagCount: 0,
      createdAt: existingCreatedAt ?? serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `questions/${question.id}`, auth);
  }
}

export async function createFirestoreQuestion(body: AdminQuestionInput): Promise<AdminQuestion> {
  try {
    const topicSnap = await getDoc(doc(db, 'topics', String(body.topicId)));
    const subjectId = topicSnap.exists() ? String(topicSnap.data().subjectId) : 'sci';
    const existingSnap = await getDocs(query(collection(db, 'questions'), limit(1000)));
    const maxId = existingSnap.docs.reduce((max, d) => Math.max(max, Number(d.data().id ?? 0)), 414);
    const nextId = maxId + 1;
    const code = `Q-${nextId}`;

    await syncQuestionToFirestore({
      id: nextId,
      code,
      topicId: body.topicId,
      subjectId,
      difficulty: body.difficulty ?? 'MEDIUM',
      en: body.en,
      ta: body.ta,
      options: body.options,
      explanationEn: body.explanationEn ?? null,
      explanationTa: body.explanationTa ?? null,
      memoryTipEn: body.memoryTipEn ?? null,
      memoryTipTa: body.memoryTipTa ?? null,
      samacheerRef: body.samacheerRef ?? null,
      pyqYear: body.pyqYear ?? null,
      isActive: body.isActive ?? true
    });

    return fetchFirestoreAdminQuestion(nextId);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'questions', auth);
  }
}

export async function updateFirestoreQuestion(
  id: number,
  body: Partial<AdminQuestionInput>
): Promise<AdminQuestion> {
  const current = await fetchFirestoreAdminQuestion(id);
  let subjectId = current.subjectId || 'sci';
  const topicId = body.topicId ?? current.topicId;
  try {
    const topicSnap = await getDoc(doc(db, 'topics', String(topicId)));
    if (topicSnap.exists()) subjectId = String(topicSnap.data().subjectId);
  } catch {
    // Keep existing subjectId
  }

  await syncQuestionToFirestore({
    id: current.id,
    code: current.code,
    topicId,
    subjectId,
    difficulty: body.difficulty ?? current.difficulty,
    en: body.en ?? current.en,
    ta: body.ta ?? current.ta,
    options: body.options ?? current.options,
    explanationEn: body.explanationEn !== undefined ? body.explanationEn : current.explanationEn,
    explanationTa: body.explanationTa !== undefined ? body.explanationTa : current.explanationTa,
    memoryTipEn: body.memoryTipEn !== undefined ? body.memoryTipEn : current.memoryTipEn,
    memoryTipTa: body.memoryTipTa !== undefined ? body.memoryTipTa : current.memoryTipTa,
    samacheerRef: body.samacheerRef !== undefined ? body.samacheerRef : current.samacheerRef,
    pyqYear: body.pyqYear !== undefined ? body.pyqYear : current.pyqYear,
    isActive: body.isActive !== undefined ? body.isActive : current.isActive
  });

  return fetchFirestoreAdminQuestion(id);
}

export async function retireFirestoreQuestion(id: number): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await updateDoc(doc(db, 'questions', String(id)), {
      isActive: false,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `questions/${id}`, auth);
  }
}

export async function fetchFirestoreAdminUsers(
  opts: { search?: string; role?: string; page?: number; pageSize?: number } = {}
): Promise<AdminUserPage> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    const term = (opts.search ?? '').trim().toLowerCase();

    const users: AdminUser[] = [];
    for (const d of snap.docs) {
      const u = d.data();
      let email = '';
      let mobile = '';
      let fullName = String(u.displayLabel ?? 'Aspirant');
      try {
        const priv = await getDoc(doc(db, 'users', d.id, 'private', 'info'));
        if (priv.exists()) {
          email = String(priv.data().email ?? '');
          mobile = priv.data().mobile ? String(priv.data().mobile) : '';
          fullName = String(priv.data().fullName ?? fullName);
        }
      } catch {
        // Ignore if private doc absent
      }
      const isAdminRole = email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
      const role: 'ADMIN' | 'LEARNER' = isAdminRole ? 'ADMIN' : 'LEARNER';
      if (opts.role === 'ADMIN' && role !== 'ADMIN') continue;
      if (
        term &&
        !fullName.toLowerCase().includes(term) &&
        !email.toLowerCase().includes(term) &&
        !mobile.toLowerCase().includes(term)
      ) {
        continue;
      }

      const attempted = Number(u.totalQuestionsAttempted ?? 0);
      const correct = Number(u.totalCorrect ?? 0);
      users.push({
        id: d.id,
        fullName,
        email,
        mobile,
        targetExamId: typeof u.targetExamId === 'string' ? u.targetExamId : null,
        role,
        status: 'ACTIVE',
        createdAt: u.createdAt ? timestampToIso(u.createdAt) : null,
        quizzesDone: Number(u.quizzesDone ?? 0),
        accuracyPct: attempted > 0 ? Math.round((correct / attempted) * 100) : 0
      });
    }

    const page = opts.page ?? 0;
    const pageSize = opts.pageSize ?? 20;
    return {
      total: users.length,
      page,
      pageSize,
      users: users.slice(page * pageSize, (page + 1) * pageSize)
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users', auth);
  }
}

export async function fetchFirestoreAdminReports(days = 7): Promise<AdminReports> {
  try {
    const subSnap = await getDocs(query(collection(db, 'subjects'), where('isActive', '==', true), limit(50)));
    const attempts: { date: string; count: number }[] = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      attempts.push({ date: dt.toISOString().slice(0, 10), count: 0 });
    }
    const accuracy = subSnap.docs.map((d) => ({
      subjectId: String(d.data().id),
      subject: String(d.data().en),
      answered: 0,
      pct: 0
    }));
    return { attempts, accuracy };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subjects', auth);
  }
}
