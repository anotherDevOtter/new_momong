'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';
import { formatPhone } from '@/lib/utils';
import type { ConfirmableCustomer } from './CustomerConfirm';

interface CustomerConfirmDialogProps {
  open: boolean;
  customer: ConfirmableCustomer | null;
  onClose: () => void;
  onConfirm: () => void;
  confirmLabel?: string;
  title?: string;
}

export function CustomerConfirmDialog({
  open,
  customer,
  onClose,
  onConfirm,
  confirmLabel = '시작하기',
  title = '이 고객으로 시작할까요?',
}: CustomerConfirmDialogProps) {
  // ESC 닫기
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  // body 스크롤 잠금
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || !customer) return null;

  const isExisting = customer.source === 'existing';
  const ageAndGender = [customer.ageGroup, customer.gender === 'female' ? '여자' : '남자']
    .filter(Boolean)
    .join(' · ');
  const rows = [
    { label: '고객명', value: customer.name },
    { label: '연락처', value: formatPhone(customer.phone ?? '') },
    { label: '연령대 · 성별', value: ageAndGender },
    { label: '직업', value: customer.occupation?.trim() },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white rounded-2xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-2">
          <div>
            <span className="inline-block text-xs font-semibold text-[#111111] border border-[#111111] rounded px-2 py-0.5 mb-2">
              {isExisting ? '기존 고객' : '신규 고객'}
            </span>
            <h2 className="text-lg font-bold text-[#111111]">{title}</h2>
          </div>
          <button
            onClick={onClose}
            className="text-[#777777] hover:text-[#111111] mt-0.5"
            aria-label="닫기"
          >
            <X size={18} />
          </button>
        </div>

        <p className="text-sm text-[#777777] mb-5">
          {isExisting ? '수정은 고객 관리에서 할 수 있어요.' : '방금 새로 등록된 고객이에요.'}
        </p>

        <dl className="border-t border-[#111111] mb-6 text-sm">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-4 py-3.5 px-0.5 border-b border-[#EDEDED]"
            >
              <dt className="text-[#777777] shrink-0">{row.label}</dt>
              <dd className={row.value ? 'text-[#111111] font-medium text-right' : 'text-[#B0B0B0] text-right'}>
                {row.value || '미입력'}
              </dd>
            </div>
          ))}
        </dl>

        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <button
            onClick={onClose}
            className="h-12 bg-transparent border border-[#111111] text-[#111111] rounded text-sm font-medium hover:bg-[#F5F5F5] transition-colors"
          >
            취소
          </button>
          <button
            onClick={onConfirm}
            className="h-12 bg-[#111111] text-white rounded text-sm font-medium hover:bg-[#222222] transition-colors"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
