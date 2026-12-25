import { Capacitor } from '@capacitor/core';
import { Preferences as CapacitorPreferences } from '@capacitor/preferences';
import { signOut as firebaseSignOut } from 'firebase/auth';
import { createApi, createCapacitorPreferences, devBaseUrl, type TnpscApi } from './api';
import { auth } from './firebase';
import {
  createFirestoreQuestion,
  deleteAttemptFromFirestore,
  ensureFirebaseUserProfile,
  fetchExamsFromFirestore,
  fetchFirestoreAdminMetrics,
  fetchFirestoreAdminQuestion,
  fetchFirestoreAdminQuestions,
  fetchFirestoreAdminReports,
  fetchFirestoreAdminUsers,
  fetchSubjectsFromFirestore,
  fetchUnitsFromFirestore,
  getFirebaseCatalogStatus,
  isFirebaseAdminUser,
  loadPreferencesFromFirestore,
  loadRecentAttemptsFromFirestore,
  loadStatsFromFirestore,
  retireFirestoreQuestion,
  saveAttemptToFirestore,
  savePreferencesToFirestore,
  syncQuestionToFirestore,
  updateFirestoreQuestion
} from './firestoreService';

function baseUrl(): string {
  const override = import.meta.env.VITE_API_BASE_URL;
  if (override) return override;

  if (typeof window !== 'undefined' && window.location?.origin) {
    return '';
  }

  return Capacitor.getPlatform() === 'android'
    ? devBaseUrl('androidEmulator')
    : devBaseUrl('web');
}

let onExpired: (() => void) | null = null;

/** Lets App.tsx drop the session when the server rejects a stale token. */
export function setSessionExpiredHandler(fn: () => void) {
  onExpired = fn;
}

const baseApi = createApi({
  baseUrl: baseUrl(),
  storage: createCapacitorPreferences(CapacitorPreferences),
  onUnauthorized: () => onExpired?.()
});

async function isCatalogSeededInFirestore(): Promise<boolean> {
  if (!auth.currentUser) return false;
  try {
    const status = await getFirebaseCatalogStatus();
    return Boolean(status?.seeded);
  } catch {
    return false;
  }
}

export const api: TnpscApi = {
  http: baseApi.http,

  async isSignedIn() {
    return (await baseApi.isSignedIn()) || auth.currentUser !== null;
  },

  register: (body) => baseApi.register(body),
  login: (body) => baseApi.login(body),
  requestPasswordReset: (body) => baseApi.requestPasswordReset(body),
  verifyResetCode: (body) => baseApi.verifyResetCode(body),
  resetPassword: (body) => baseApi.resetPassword(body),

  async logout() {
    await Promise.allSettled([baseApi.logout(), firebaseSignOut(auth)]);
  },

  async me() {
    if (await baseApi.isSignedIn()) {
      return baseApi.me();
    }
    if (auth.currentUser) {
      return (await ensureFirebaseUserProfile(auth.currentUser)).user;
    }
    return baseApi.me();
  },

  async exams() {
    if (auth.currentUser && (await isCatalogSeededInFirestore())) {
      return fetchExamsFromFirestore(auth.currentUser.uid);
    }
    return baseApi.exams();
  },

  async subjects(examId) {
    if (auth.currentUser && (await isCatalogSeededInFirestore())) {
      return fetchSubjectsFromFirestore(auth.currentUser.uid, examId);
    }
    return baseApi.subjects(examId);
  },

  topics: (subjectId) => baseApi.topics(subjectId),

  async units(subjectId) {
    if (auth.currentUser && (await isCatalogSeededInFirestore())) {
      return fetchUnitsFromFirestore(subjectId);
    }
    return baseApi.units(subjectId);
  },

  async loadContent(examId) {
    const [exams, subjects] = await Promise.all([api.exams(), api.subjects(examId)]);
    const lists = await Promise.all(subjects.map((s) => api.topics(s.id)));
    const topicsBySubject: Record<string, Awaited<ReturnType<TnpscApi['topics']>>> = {};
    subjects.forEach((s, i) => {
      topicsBySubject[s.id] = lists[i];
    });
    return { exams, subjects, topicsBySubject };
  },

  startQuiz: (body) => baseApi.startQuiz(body),
  answer: (sessionId, questionId, selectedOptionId) => baseApi.answer(sessionId, questionId, selectedOptionId),

  async submitQuiz(sessionId, timeTakenSecs) {
    const result = await baseApi.submitQuiz(sessionId, timeTakenSecs);
    if (auth.currentUser) {
      await saveAttemptToFirestore(auth.currentUser.uid, result);
    }
    return result;
  },

  result: (sessionId) => baseApi.result(sessionId),

  async recentAttempts(limit = 5) {
    if (auth.currentUser) {
      return loadRecentAttemptsFromFirestore(auth.currentUser.uid, limit);
    }
    return baseApi.recentAttempts(limit);
  },

  async deleteAttempt(sessionId) {
    const hasToken = await baseApi.isSignedIn();
    if (auth.currentUser) {
      await deleteAttemptFromFirestore(auth.currentUser.uid, sessionId);
      if (hasToken) {
        await baseApi.deleteAttempt(sessionId).catch(() => {});
      }
      return;
    }
    await baseApi.deleteAttempt(sessionId);
  },

  async stats() {
    if (auth.currentUser) {
      return loadStatsFromFirestore(auth.currentUser.uid);
    }
    return baseApi.stats();
  },

  async preferences() {
    if (auth.currentUser) {
      return loadPreferencesFromFirestore(auth.currentUser.uid);
    }
    return baseApi.preferences();
  },

  async savePreferences(patch) {
    const hasToken = await baseApi.isSignedIn();
    let saved: Awaited<ReturnType<TnpscApi['preferences']>> | null = null;
    if (hasToken) {
      saved = await baseApi.savePreferences(patch);
    }
    if (auth.currentUser) {
      const fbSaved = await savePreferencesToFirestore(auth.currentUser.uid, patch);
      return fbSaved;
    }
    if (saved) return saved;
    return baseApi.savePreferences(patch);
  },

  async setTargetExam(examId) {
    const hasToken = await baseApi.isSignedIn();
    let updated: Awaited<ReturnType<TnpscApi['me']>> | null = null;
    if (hasToken) {
      updated = await baseApi.setTargetExam(examId);
    }
    if (auth.currentUser) {
      await savePreferencesToFirestore(auth.currentUser.uid, { targetExamId: examId });
      if (!updated) {
        return (await ensureFirebaseUserProfile(auth.currentUser)).user;
      }
    }
    if (updated) return updated;
    return baseApi.setTargetExam(examId);
  },

  admin: {
    async metrics() {
      if (await baseApi.isSignedIn()) return baseApi.admin.metrics();
      if (auth.currentUser) return fetchFirestoreAdminMetrics();
      return baseApi.admin.metrics();
    },
    async questions(opts) {
      if (await baseApi.isSignedIn()) return baseApi.admin.questions(opts);
      if (auth.currentUser) return fetchFirestoreAdminQuestions(opts);
      return baseApi.admin.questions(opts);
    },
    async question(id) {
      if (await baseApi.isSignedIn()) return baseApi.admin.question(id);
      if (auth.currentUser) return fetchFirestoreAdminQuestion(id);
      return baseApi.admin.question(id);
    },
    async createQuestion(body) {
      if (await baseApi.isSignedIn()) {
        const created = await baseApi.admin.createQuestion(body);
        if (auth.currentUser && (await isFirebaseAdminUser(auth.currentUser))) {
          await syncQuestionToFirestore({
            id: created.id,
            code: created.code,
            topicId: created.topicId,
            subjectId: created.subjectId ?? 'sci',
            difficulty: created.difficulty,
            en: created.en,
            ta: created.ta,
            options: created.options,
            explanationEn: created.explanationEn,
            explanationTa: created.explanationTa,
            memoryTipEn: created.memoryTipEn,
            memoryTipTa: created.memoryTipTa,
            samacheerRef: created.samacheerRef,
            pyqYear: created.pyqYear,
            isActive: created.isActive
          }).catch(() => {});
        }
        return created;
      }
      return createFirestoreQuestion(body);
    },
    async updateQuestion(id, body) {
      if (await baseApi.isSignedIn()) {
        const updated = await baseApi.admin.updateQuestion(id, body);
        if (auth.currentUser && (await isFirebaseAdminUser(auth.currentUser))) {
          await syncQuestionToFirestore({
            id: updated.id,
            code: updated.code,
            topicId: updated.topicId,
            subjectId: updated.subjectId ?? 'sci',
            difficulty: updated.difficulty,
            en: updated.en,
            ta: updated.ta,
            options: updated.options,
            explanationEn: updated.explanationEn,
            explanationTa: updated.explanationTa,
            memoryTipEn: updated.memoryTipEn,
            memoryTipTa: updated.memoryTipTa,
            samacheerRef: updated.samacheerRef,
            pyqYear: updated.pyqYear,
            isActive: updated.isActive
          }).catch(() => {});
        }
        return updated;
      }
      return updateFirestoreQuestion(id, body);
    },
    async retireQuestion(id) {
      if (await baseApi.isSignedIn()) {
        await baseApi.admin.retireQuestion(id);
        if (auth.currentUser && (await isFirebaseAdminUser(auth.currentUser))) {
          await retireFirestoreQuestion(id).catch(() => {});
        }
        return;
      }
      await retireFirestoreQuestion(id);
    },
    importQuestions: (body) => baseApi.admin.importQuestions(body),
    async users(opts) {
      if (await baseApi.isSignedIn()) return baseApi.admin.users(opts);
      if (auth.currentUser) return fetchFirestoreAdminUsers(opts);
      return baseApi.admin.users(opts);
    },
    setUserStatus: (id, status) => baseApi.admin.setUserStatus(id, status),
    async reports(days = 7) {
      if (await baseApi.isSignedIn()) return baseApi.admin.reports(days);
      if (auth.currentUser) return fetchFirestoreAdminReports(days);
      return baseApi.admin.reports(days);
    }
  }
};

export const API_BASE_URL = baseUrl();
export const DEFAULT_EXAM_ID = 'g4';
