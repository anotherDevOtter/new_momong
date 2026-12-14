'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { clearAdminToken } from '@/utils/auth';
import { IS_LOCAL_DEV, LOCAL_ONLY_PATHS, OWNER_ONLY_PATHS, useIsOwner } from '@/lib/localOnly';

interface AdminHeaderProps {
  currentPath: string;
}

export default function AdminHeader({ currentPath }: AdminHeaderProps) {
  const router = useRouter();
  const owner = useIsOwner();

  const handleLogout = () => {
    clearAdminToken();
    router.push('/login');
  };

  const navLinks = [
    { href: '/dashboard', label: '대시보드' },
    { href: '/insights', label: '고객 통계' },
    { href: '/users', label: '매장 관리' },
    { href: '/treatment-photos', label: '시술 사진' },
    { href: '/features', label: '기능 설정' },
    { href: '/face-modules', label: '얼굴분석 모듈' },
    { href: '/face-analysis-test', label: '얼굴 분석 테스트' },
    { href: '/face-criteria', label: '측정 기준' },
    { href: '/landmark-review', label: '랜드마크 검수' },
    { href: '/landmark-truth', label: '랜드마크 정답' },
  ].filter(
    (link) =>
      (IS_LOCAL_DEV || !LOCAL_ONLY_PATHS.includes(link.href)) && (owner || !OWNER_ONLY_PATHS.includes(link.href)),
  );

  return (
    <header className="border-b border-[#E5E5E5] bg-white">
      <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-8">
          <span className="text-xs font-medium tracking-widest text-[#111111] uppercase">
            MERCI MOMONG
          </span>
          <nav className="flex items-center gap-6">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm transition-colors ${
                  currentPath === link.href
                    ? 'text-[#111111] font-medium'
                    : 'text-[#999999] hover:text-[#111111]'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <button
          onClick={handleLogout}
          className="text-xs text-[#999999] hover:text-[#111111] transition-colors"
        >
          로그아웃
        </button>
      </div>
    </header>
  );
}
