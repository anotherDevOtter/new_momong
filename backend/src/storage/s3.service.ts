import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

/**
 * S3 presigned URL 발급 (업로드 PUT · 조회 GET).
 *
 * 예전에는 PythonAnalysisService 안에 있었다. 얼굴 분석이 브라우저로 옮겨가면서
 * Python 호출을 걷어내기 위해 분리했다 (INFRA-MIGRATION B3, 2026-10-10).
 * 얼굴 분석 촬영본과 사전설문 사진이 같이 쓴다.
 */
@Injectable()
export class S3Service {
  private readonly logger = new Logger(S3Service.name);
  private readonly bucketName: string | undefined;
  private readonly s3Client: S3Client | undefined;
  private readonly presignedUrlExpiresIn: number;
  /** 사진을 '보는' 서명 주소의 유효 시간(초). 올리는 주소(presignedUrlExpiresIn)와 따로 둔다 */
  private readonly downloadUrlExpiresIn: number;

  constructor(private readonly configService: ConfigService) {
    this.bucketName = this.configService.get<string>('AWS_S3_BUCKET');
    const region = this.configService.get<string>('AWS_REGION');
    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>('AWS_SECRET_ACCESS_KEY');
    const expiresIn = this.configService.get<string>('AWS_PRESIGNED_EXPIRES_IN');
    this.presignedUrlExpiresIn = expiresIn && Number(expiresIn) > 0 ? Number(expiresIn) : 300;
    // 보는 주소가 5분이면 상담 도중(특히 2WAY·3WAY 처럼 사진 뒤 화면이 긴 코스)·공유 링크를 띄워 둔 사이
    // 만료돼 리포트 사진 칸이 빈 회색으로 나왔다 (2026-12-20 현장 제보). 기본 6시간 — 상담 하루치를 넉넉히 덮는다.
    // 서명 최대치(7일)를 넘지 않게 자른다.
    const downloadExpiresIn = Number(this.configService.get<string>('AWS_PRESIGNED_DOWNLOAD_EXPIRES_IN'));
    this.downloadUrlExpiresIn = Math.min(downloadExpiresIn > 0 ? downloadExpiresIn : 6 * 60 * 60, 7 * 24 * 60 * 60);

    if (region) {
      this.s3Client = new S3Client({
        region,
        credentials:
          accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
      });
    } else {
      this.logger.warn('AWS_REGION 미설정 — S3 presigned URL 생성 비활성화');
    }
  }

  /**
   * 클라이언트가 S3 에 이미지를 직접 PUT 할 수 있는 presigned URL 발급.
   */
  async createUploadPresignedUrl(opts: { key: string; contentType: string }) {
    if (!this.s3Client || !this.bucketName) {
      throw new InternalServerErrorException('S3 설정이 누락되었습니다 (AWS_REGION/AWS_S3_BUCKET)');
    }
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: opts.key,
      ContentType: opts.contentType,
    });
    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: this.presignedUrlExpiresIn,
    });
    const region = this.configService.get<string>('AWS_REGION');
    const publicUrl = `https://${this.bucketName}.s3.${region}.amazonaws.com/${opts.key}`;
    return { uploadUrl, publicUrl, key: opts.key, expiresIn: this.presignedUrlExpiresIn };
  }

  /**
   * 저장된 S3 객체를 GET 으로 열어볼 수 있는 presigned URL 발급.
   * 우리 버킷의 객체일 때만 서명하고, 그 외는 원본 그대로 반환.
   */
  async createDownloadPresignedUrl(originalUrl: string): Promise<string> {
    if (!originalUrl) throw new InternalServerErrorException('이미지 URL 누락');

    let parsed: URL;
    try {
      parsed = new URL(originalUrl);
    } catch {
      return originalUrl;
    }
    if (parsed.searchParams.has('X-Amz-Signature')) return originalUrl;

    const loc = this.extractS3Location(parsed);
    if (!loc) return originalUrl;
    if (!this.s3Client || !this.bucketName) return originalUrl;
    if (loc.bucket !== this.bucketName) {
      this.logger.warn(`버킷 불일치 expected=${this.bucketName} got=${loc.bucket}`);
      return originalUrl;
    }
    const cmd = new GetObjectCommand({ Bucket: loc.bucket, Key: loc.key });
    return getSignedUrl(this.s3Client, cmd, { expiresIn: this.downloadUrlExpiresIn });
  }

  /**
   * 저장된 JSON(상담 기록 등) 안의 우리 버킷 사진 주소를 모두 새 GET 서명 주소로 바꿔 돌려준다.
   * 예전에 서명 주소를 그대로 저장한 기록(5분 뒤 만료)도 서명을 떼고 다시 서명하므로 다시 열린다.
   * DB 에는 서명 없는 원래 주소를 저장하고, 읽을 때만 이걸로 서명한다. (2026-10-11)
   */
  async refreshOwnUrls<T>(value: T): Promise<T> {
    if (typeof value === 'string') {
      if (!value.startsWith('https://') || !this.isOwnBucketUrl(value)) return value;
      return (await this.createDownloadPresignedUrl(value.split('?')[0])) as unknown as T;
    }
    if (Array.isArray(value)) {
      return (await Promise.all(value.map((v) => this.refreshOwnUrls(v)))) as unknown as T;
    }
    if (value && typeof value === 'object') {
      const entries = await Promise.all(
        Object.entries(value as Record<string, unknown>).map(async ([k, v]) => [k, await this.refreshOwnUrls(v)] as const),
      );
      return Object.fromEntries(entries) as T;
    }
    return value;
  }

  /** 이 URL 이 우리 버킷의 객체인지 (분석 결과 저장 시 촬영본 URL 검증용) */
  isOwnBucketUrl(url: string): boolean {
    return this.ownKey(url) !== null;
  }

  /** 우리 버킷 주소면 객체 키, 아니면 null. 서명(쿼리)은 무시한다 */
  ownKey(url: string): string | null {
    try {
      const loc = this.extractS3Location(new URL(url));
      return loc && this.bucketName && loc.bucket === this.bucketName ? loc.key : null;
    } catch {
      return null;
    }
  }

  /** JSON 안의 우리 버킷 사진 키를 모두 모은다 */
  collectOwnKeys(value: unknown, out: Set<string> = new Set()): Set<string> {
    if (typeof value === 'string') {
      if (value.startsWith('https://')) {
        const key = this.ownKey(value);
        if (key) out.add(key);
      }
    } else if (Array.isArray(value)) {
      for (const v of value) this.collectOwnKeys(v, out);
    } else if (value && typeof value === 'object') {
      for (const v of Object.values(value as Record<string, unknown>)) this.collectOwnKeys(v, out);
    }
    return out;
  }

  /**
   * 저장하려는 JSON 의 우리 버킷 사진이 허용된 경로 아래에 있는지 확인한다.
   * 읽을 때 우리 버킷 주소면 모두 서명해 주므로(refreshOwnUrls), 남의 사진 키를 끼워 넣어
   * 서명 주소를 받아 가지 못하게 저장 단계에서 막는다. (TODO S7, 2026-10-11)
   * `alreadyStored` 의 키는 예전부터 있던 것이라 통과 (D2 버그로 예전 촬영본은 `face-analysis/anonymous/`).
   * 허용되지 않은 키 목록을 돌려준다.
   */
  disallowedKeys(value: unknown, prefixes: string[], alreadyStored?: unknown): string[] {
    const stored = alreadyStored === undefined ? new Set<string>() : this.collectOwnKeys(alreadyStored);
    return [...this.collectOwnKeys(value)].filter(
      (key) => !stored.has(key) && !prefixes.some((p) => key.startsWith(p)),
    );
  }

  extractS3Location(url: URL): { bucket: string; key: string } | null {
    const host = url.hostname.split('.');
    // virtual-hosted: <bucket>.s3.<region>.amazonaws.com
    if (host.length >= 3 && host[1] === 's3') {
      const bucket = host[0];
      const key = url.pathname.replace(/^\/+/, '');
      if (!bucket || !key) return null;
      return { bucket, key: decodeURIComponent(key) };
    }
    // path-style: s3.<region>.amazonaws.com/<bucket>/<key>
    if (host[0] === 's3') {
      const [bucket, ...rest] = url.pathname.replace(/^\/+/, '').split('/');
      if (!bucket || rest.length === 0) return null;
      return { bucket, key: decodeURIComponent(rest.join('/')) };
    }
    return null;
  }
}
