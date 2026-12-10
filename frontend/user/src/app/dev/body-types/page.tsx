'use client';

/**
 * 리포트 BODY TYPE 장을 9가지 실루엣 모두 눌러 가며 보는 개발 페이지.
 * 위 칸에서 체형(스트레이트·웨이브·내추럴)과 실루엣을 고르면 아래 리포트가 바로 바뀐다.
 * 운영 빌드에서는 열리지 않는다.
 */

import { Suspense } from 'react';
import { notFound, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { BodyTypeReportPage } from '@/components/new/BodyTypeReport';
import { BODY_TYPES, BODY_TYPE_INFO, type BodyType } from '@/components/new/bodyTypeData';
import { TYPE_GUIDE } from '@/components/new/bodyTypeGuide';
import { BodySilhouette, SilhouetteShape } from '@/components/new/bodyTypeVisuals';
import { AssetImage, bodyAsset } from '@/components/new/bodyAssets';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

function Viewer() {
  const q = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const qType = q.get('type') as BodyType | null;
  const type: BodyType = qType && BODY_TYPES.includes(qType) ? qType : 'straight';
  const sils = TYPE_GUIDE[type].silhouettes;
  const sil = sils.find((s) => s.id === q.get('sil'))?.id ?? sils[0].id;
  const pick = (t: BodyType, s: string) => router.replace(`${path}?type=${t}&sil=${s}`, { scroll: false });

  return (
    <div style={{ background: '#FFFFFF', minHeight: '100vh' }}>
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: 'rgba(255,255,255,0.96)', borderBottom: '1px solid #EEEEEE' }}>
        <div className="max-w-3xl mx-auto" style={{ padding: '14px 20px' }}>
          <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.24em', color: '#999999', marginBottom: 10 }}>BODY TYPE · 9가지 미리보기</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {BODY_TYPES.map((t) => (
              <div key={t}>
                {/* 체형은 3D 사진 — 누르면 그 체형의 첫 실루엣 */}
                <button
                  type="button"
                  onClick={() => pick(t, TYPE_GUIDE[t].silhouettes[0].id)}
                  aria-pressed={t === type}
                  style={{
                    width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '6px 4px 8px',
                    marginBottom: 4, borderRadius: 4, cursor: 'pointer', background: t === type ? '#F5F5F2' : '#FFFFFF',
                    border: `1px solid ${t === type ? '#111111' : '#E5E5E5'}`,
                  }}
                >
                  <span style={{ opacity: t === type ? 1 : 0.6 }}>
                    <AssetImage src={bodyAsset.type(t)} alt={`${BODY_TYPE_INFO[t].ko} 체형`} width={54} height={72}>
                      <BodySilhouette type={t} size={72} />
                    </AssetImage>
                  </span>
                  <span style={{ fontSize: 12, fontWeight: t === type ? 600 : 400, color: t === type ? '#111111' : '#777777' }}>
                    {BODY_TYPE_INFO[t].ko}
                  </span>
                </button>
                {/* 실루엣은 2D 선 그림 */}
                <div style={{ display: 'flex', gap: 4 }}>
                  {TYPE_GUIDE[t].silhouettes.map((s) => {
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
                          <SilhouetteShape id={s.id} active={on} size={40} flat />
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
      <BodyTypeReportPage key={`${type}-${sil}`} data={{ type, others: [], balance: {}, silhouette: sil }} />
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
