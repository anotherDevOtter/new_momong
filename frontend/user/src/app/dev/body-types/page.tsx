'use client';

/**
 * 리포트 BODY TYPE 장을 9가지 실루엣 모두 눌러 가며 보는 개발 페이지.
 * 위 칸에서 체형(스트레이트·웨이브·내추럴)과 실루엣을 고르면 아래 리포트가 바로 바뀐다.
 * 운영 빌드에서는 열리지 않는다.
 */

import { Suspense } from 'react';
import { notFound, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { BodyTypeReportPage, TypeFrontSide } from '@/components/new/BodyTypeReport';
import { BODY_TYPES, BODY_TYPE_INFO, type BodyType } from '@/components/new/bodyTypeData';
import { TYPE_GUIDE } from '@/components/new/bodyTypeGuide';
import { MALE_TYPE_GUIDE } from '@/components/new/bodyTypeGuideMale';
import { SilhouetteShape } from '@/components/new/bodyTypeVisuals';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

function Viewer() {
  const q = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const qType = q.get('type') as BodyType | null;
  const type: BodyType = qType && BODY_TYPES.includes(qType) ? qType : 'straight';
  // ?gender=male 이면 남자용 실루엣(골격마다 2개)
  const male = q.get('gender') === 'male';
  const GUIDE = male ? MALE_TYPE_GUIDE : TYPE_GUIDE;
  const sils = GUIDE[type].silhouettes;
  const sil = sils.find((s) => s.id === q.get('sil'))?.id ?? sils[0].id;
  const pick = (t: BodyType, s: string) => router.replace(`${path}?type=${t}&sil=${s}${male ? '&gender=male' : ''}`, { scroll: false });

  return (
    <div style={{ background: '#FFFFFF', minHeight: '100vh' }}>
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: 'rgba(255,255,255,0.96)', borderBottom: '1px solid #EEEEEE' }}>
        <div className="max-w-3xl mx-auto" style={{ padding: '14px 20px' }}>
          <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.24em', color: '#999999', marginBottom: 10 }}>BODY TYPE · {male ? '남자 6가지' : '9가지'} 미리보기</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {BODY_TYPES.map((t) => (
              <div key={t}>
                {/* 체형은 3D 사진 — 누르면 그 체형의 첫 실루엣 */}
                <button
                  type="button"
                  onClick={() => pick(t, GUIDE[t].silhouettes[0].id)}
                  aria-pressed={t === type}
                  style={{
                    width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '6px 4px 8px',
                    marginBottom: 4, borderRadius: 4, cursor: 'pointer', background: t === type ? '#F5F5F2' : '#FFFFFF',
                    border: `1px solid ${t === type ? '#111111' : '#E5E5E5'}`,
                  }}
                >
                  <span style={{ opacity: t === type ? 1 : 0.6 }}>
                    <TypeFrontSide type={t} height={80} labels={false} male={male} />
                  </span>
                  <span style={{ fontSize: 12, fontWeight: t === type ? 600 : 400, color: t === type ? '#111111' : '#777777' }}>
                    {BODY_TYPE_INFO[t].ko}
                  </span>
                </button>
                {/* 실루엣은 2D 선 그림 */}
                <div style={{ display: 'flex', gap: 4 }}>
                  {GUIDE[t].silhouettes.map((s) => {
                    const on = t === type && s.id === sil;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => pick(t, s.id)}
                        aria-pressed={on}
                        style={{
                          flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '6px 2px',
                          borderRadius: 4, cursor: 'pointer', background: on ? '#F5F5F2' : '#FFFFFF',
                          border: `1px solid ${on ? '#111111' : '#E5E5E5'}`, color: '#111111',
                        }}
                      >
                        <span style={{ height: 40, display: 'flex', alignItems: 'center' }}>
                          <SilhouetteShape id={s.id} active={on} size={40} flat male={male} />
                        </span>
                        <span style={{ fontSize: 11, fontWeight: on ? 600 : 400 }}>{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <BodyTypeReportPage key={`${type}-${sil}-${male}`} data={{ type, others: [], balance: {}, silhouette: sil, male }} />
    </div>
  );
}

export default function BodyTypesDevPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return (
    <Suspense>
      <Viewer />
    </Suspense>
  );
}
