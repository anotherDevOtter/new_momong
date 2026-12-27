/**
 * 정면 얼굴 사진 파일 하나 → 얼굴 측정 · 업로드 · 저장 (화면 없이).
 * 촬영 화면(FaceAnalysisCapture)과, 퍼스널컬러 사진으로 미리 분석해 두는 상담 화면이 같이 쓴다.
 */
import { requestUploadUrl, uploadToS3, analyzeFace, type AnalyzeResponse } from '@/utils/face-analysis-api';
import { measureFaceFromFile, type SideShot } from '@/lib/face-measure/browser';
import { ENGINE } from '@/lib/face-measure';

/** file 은 이미 업로드 한도(3MB / 2048px)에 맞춘 것. side: 45도 사진 (없으면 정면만 잰다) */
export async function analyzeFaceFile(file: File, gender?: string, side?: SideShot | null): Promise<{ result: AnalyzeResponse; publicUrl: string }> {
  // 1) 브라우저에서 얼굴 자동 측정 — 업로드할 파일 그대로 (2026-10-10, 예전에는 서버 Python)
  //    얼굴을 못 찾으면 올리지 않고 바로 다시 찍게 한다
  const sex = gender === 'male' || gender === '남자' ? 'male' : gender === 'female' || gender === '여자' ? 'female' : undefined;
  const measured = await measureFaceFromFile(
    file,
    sex,
    side ? { landmarks: side.landmarks, width: side.width, height: side.height } : undefined,
  );
  if (!measured) throw new Error('얼굴을 감지할 수 없습니다');

  // 2) S3 presigned URL 발급 (백엔드가 3MB 한도 확인) → 직접 업로드
  const { uploadUrl, publicUrl } = await requestUploadUrl(file.type, undefined, file.size);
  await uploadToS3(uploadUrl, file, file.type);

  // 3) 측정 결과 저장 (서버는 검증 후 저장만 한다)
  const result = await analyzeFace({
    faceImageUrl: publicUrl,
    wnc: measured.result.wnc,
    snh: measured.result.snh,
    engine: ENGINE,
  });
  result.clientTiming = { landmarkMs: measured.landmarkMs, measureMs: measured.measureMs };
  return { result, publicUrl };
}
