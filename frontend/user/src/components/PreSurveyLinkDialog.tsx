'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, MessageSquare, Share2, X } from 'lucide-react';
import { buildPreSurveyUrl } from '@/utils/pre-survey-api';
import { useAuth } from '@/contexts/AuthContext';

interface PreSurveyLinkDialogProps {
  open: boolean;
  surveyToken: string | null;
  customerName: string;
  /** 고객 연락처 — 있으면 문자 앱에 받는 사람으로 미리 채운다 */
  customerPhone?: string;
  onClose: () => void;
}

/**
 * 문자용 지점 이름: 'MERCI MOMONG 사당' → 'MERCI MOMONG 사당점'.
 * 한글로 끝나고 아직 '점'이 없을 때만 붙인다 (영문만 있는 이름·이미 '점'으로 끝나는 이름은 그대로).
 */
export function toBranchName(name?: string | null): string {
  const trimmed = (name || '').trim();
  if (!trimmed || trimmed.endsWith('점')) return trimmed;
  return /[가-힣]$/.test(trimmed) ? `${trimmed}점` : trimmed;
}

export function PreSurveyLinkDialog({
  open,
  surveyToken,
  customerName,
  customerPhone,
  onClose,
}: PreSurveyLinkDialogProps) {
  const [copied, setCopied] = useState(false);
  const { user } = useAuth();
  const storeName = toBranchName(user?.storeName);
  const url = surveyToken ? buildPreSurveyUrl(surveyToken) : '';
  // 문자에는 'https://www.' 를 뺀 짧은 주소를 넣는다 — 휴대폰이 'merci-momong.com/...' 도 링크로 알아보고,
  // 이 주소(www 없음)로도 사이트가 바로 열린다 (2026-12-15 확인)
  const shortUrl = url.replace(/^https?:\/\/(www\.)?/, '');
  const message = [
    storeName ? `[${storeName}]` : null,
    `${customerName} 고객님, 안녕하세요.`,
    '방문 전 헤어컨설팅 사전 인터뷰 부탁드립니다.',
    shortUrl,
  ]
    .filter(Boolean)
    .join('\n');
  const phoneDigits = (customerPhone || '').replace(/[^0-9+]/g, '');
  // 창은 버튼을 눌러야 열리므로(서버 렌더 없음) 브라우저 기능을 바로 확인해도 된다
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  // iOS·안드로이드 모두 본문이 채워지도록 '?&body=' 형식을 쓴다
  const smsHref = `sms:${phoneDigits}?&body=${encodeURIComponent(message)}`;

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open || !surveyToken) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    try {
      await navigator.share({ text: message });
    } catch {
      // 사용자가 공유 창을 닫은 경우 — 아무것도 하지 않음
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={onClose}>
      <div
        className="w-full max-w-md bg-white border border-[#E5E5E5] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E5E5] px-6 py-4">
          <h2 className="text-base font-semibold text-[#111111]">사전설문지 링크</h2>
          <button onClick={onClose} className="text-[#999999] hover:text-[#111111] transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-6 space-y-5">
          <p className="text-sm text-[#555555]">
            <span className="font-medium text-[#111111]">{customerName}</span> 고객님께 아래 링크를 전달해 주세요.
          </p>

          <div className="flex items-center gap-2">
            <div className="flex-1 px-3 py-2 bg-[#FAFAFA] border border-[#E5E5E5] text-xs text-[#555555] font-mono truncate">
              {url}
            </div>
            <button
              onClick={handleCopy}
              className="shrink-0 w-9 h-9 flex items-center justify-center border border-[#E5E5E5] bg-white hover:border-[#111111] transition-colors"
            >
              {copied ? <Check size={14} className="text-[#111111]" /> : <Copy size={14} className="text-[#999999]" />}
            </button>
          </div>

          <div className={canShare ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1'}>
            <a
              href={smsHref}
              className="flex items-center justify-center gap-2 h-11 border border-[#111111] bg-transparent text-[#111111] text-sm hover:bg-[#FAFAFA] transition-colors"
            >
              <MessageSquare size={15} />
              문자로 바로 보내기
            </a>
            {canShare && (
              <button
                onClick={handleShare}
                className="flex items-center justify-center gap-2 h-11 border border-[#111111] text-[#111111] text-sm hover:bg-[#FAFAFA] transition-colors"
              >
                <Share2 size={15} />
                카카오톡 등 공유
              </button>
            )}
          </div>

          <p className="text-xs text-[#999999] leading-relaxed">
            {phoneDigits
              ? `버튼을 누르면 ${customerPhone} 번호로 안내 문자가 채워진 채 열려요. 전송만 누르시면 됩니다.`
              : '등록된 연락처가 없어 문자 앱에서 받는 사람을 직접 골라 주세요.'}{' '}
            고객님이 작성을 완료하면 사전 설문 탭에 자동으로 표시됩니다.
          </p>
        </div>

        <div className="border-t border-[#E5E5E5] px-6 py-4 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 text-sm text-[#111111] border border-[#111111] hover:bg-[#FAFAFA] transition-colors"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
