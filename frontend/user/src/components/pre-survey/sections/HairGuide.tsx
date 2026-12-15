'use client';

// 얼굴 사진은 방문 시 매장에서 찍으므로 사전설문에서는 받지 않는다 (2026-12-15).
// 예전에 받은 facePhotos 는 상세 보기에서 그대로 보인다.
import { PageLayout } from '../PageLayout';
import { PhotoUploader } from '../PhotoUploader';

// 헤어스타일 레퍼런스 사진은 넉넉히 받는다 (예전 3장 → 10장, 2026-12-15). 한 번에 여러 장 고를 수 있다.
const MAX_HAIR_PHOTOS = 10;

interface HairGuideProps {
  surveyToken: string;
  preferredHairPhotos: string[];
  dislikedHairPhotos: string[];
  photoDisplayUrls: Record<string, string>;
  onChangePreferredHairPhotos: (next: string[]) => void;
  onChangeDislikedHairPhotos: (next: string[]) => void;
  onPrev: () => void;
  onNext?: () => void;
  nextLabel?: string;
}

export function HairGuide({
  surveyToken,
  preferredHairPhotos,
  dislikedHairPhotos,
  photoDisplayUrls,
  onChangePreferredHairPhotos,
  onChangeDislikedHairPhotos,
  onPrev,
  onNext,
  nextLabel,
}: HairGuideProps) {
  return (
    <PageLayout pageNumber={7} totalPages={8} onPrev={onPrev} onNext={onNext} nextLabel={nextLabel}>
      <div className="bg-white px-7 py-16">
        <div className="mb-16 pb-12 border-b border-[#E5E5E5]">
          <h2 className="text-[28px] text-[#111111] mb-8 text-center" style={{ fontWeight: 700, letterSpacing: '0.01em' }}>
            헤어스타일 사진
          </h2>
          <p className="text-[13px] text-[#7A7A7A] leading-[1.5] text-center max-w-[320px] mx-auto" style={{ fontWeight: 400 }}>
            원하시는 분위기와 피하고 싶은 스타일을 <br />
            사진으로 알려주시면 상담에 큰 도움이 됩니다. <br />
            얼굴 사진은 방문하셨을 때 매장에서 촬영합니다.
          </p>
        </div>

        <div className="mb-16 space-y-10">
          <PhotoUploader
            label="선호하는 헤어스타일 사진"
            hint="원하는 분위기의 레퍼런스 사진을 올려주세요 (여러 장 한 번에 선택 가능)"
            surveyToken={surveyToken}
            photos={preferredHairPhotos}
            max={MAX_HAIR_PHOTOS}
            onChange={onChangePreferredHairPhotos}
            displayUrlMap={photoDisplayUrls}
          />
          <PhotoUploader
            label="비선호 헤어스타일 사진"
            hint="피하고 싶은 스타일의 사진을 올려주세요 (여러 장 한 번에 선택 가능)"
            surveyToken={surveyToken}
            photos={dislikedHairPhotos}
            max={MAX_HAIR_PHOTOS}
            onChange={onChangeDislikedHairPhotos}
            displayUrlMap={photoDisplayUrls}
          />
        </div>
      </div>
    </PageLayout>
  );
}
