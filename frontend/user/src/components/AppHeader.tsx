'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';

export function AppHeader() {
  const { user, logout, updateStoreName } = useAuth();
  // 매장 이름 고치기 — 리포트 DESIGNER 칸에 이 이름이 나온다 (2026-12-09)
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const startEdit = () => {
    setDraft(user?.storeName ?? '');
    setError('');
    setEditing(true);
  };

  const save = async () => {
    const name = draft.trim();
    if (!name) { setError('매장 이름을 입력해 주세요'); return; }
    if (name === user?.storeName) { setEditing(false); return; }
    setSaving(true);
    setError('');
    try {
      await updateStoreName(name);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : '매장 이름을 바꾸지 못했습니다');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-white">
      <Link
        href="/"
        className="text-[11px] tracking-[0.25em] text-[#111111] uppercase font-medium hover:opacity-70 transition-opacity"
      >
        MERCI MOMONG
      </Link>

      <div className="flex items-center gap-2">
        {user && !editing && (
          <Link
            href="/customers"
            className="text-xs text-gray-400 hover:text-gray-700 px-2 py-1 border border-gray-200 rounded hover:border-gray-400 transition-colors"
          >
            고객 목록
          </Link>
        )}
        {user && !editing && (
          <button
            type="button"
            onClick={startEdit}
            title="매장 이름 바꾸기"
            className="text-xs text-gray-400 hover:text-gray-700 px-1 py-1 underline-offset-4 hover:underline"
          >
            {user.storeName || '매장 이름 입력'}
          </button>
        )}
        {user && editing && (
          <form
            onSubmit={(e) => { e.preventDefault(); save(); }}
            className="flex items-center gap-1.5"
          >
            <input
              autoFocus
              value={draft}
              onChange={(e) => { setDraft(e.target.value); setError(''); }}
              onKeyDown={(e) => { if (e.key === 'Escape') setEditing(false); }}
              maxLength={100}
              placeholder="메르시모몽 숙대점"
              aria-label="매장 이름"
              className="text-xs text-gray-700 px-2 py-1 border border-gray-300 rounded w-40 focus:outline-none focus:border-gray-500"
            />
            <button
              type="submit"
              disabled={saving}
              className="text-xs text-white bg-[#111111] px-2 py-1 rounded hover:opacity-80 disabled:opacity-50"
            >
              {saving ? '저장 중' : '저장'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-xs text-gray-400 px-2 py-1 border border-gray-200 rounded hover:border-gray-400"
            >
              취소
            </button>
            {error && <span className="text-xs text-red-500">{error}</span>}
          </form>
        )}
        {user && !editing && (
          <button
            onClick={logout}
            className="text-xs text-gray-400 hover:text-gray-700 px-2 py-1 border border-gray-200 rounded hover:border-gray-400 transition-colors"
          >
            로그아웃
          </button>
        )}
      </div>
    </div>
  );
}
