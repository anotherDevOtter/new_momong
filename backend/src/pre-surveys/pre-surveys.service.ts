import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes, randomUUID } from 'crypto';
import { PreSurvey } from './pre-surveys.entity';
import { Customer } from '../customers/customers.entity';
import { S3Service } from '../storage/s3.service';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

@Injectable()
export class PreSurveysService {
  constructor(
    @InjectRepository(PreSurvey)
    private readonly repo: Repository<PreSurvey>,
    @InjectRepository(Customer)
    private readonly customers: Repository<Customer>,
    private readonly s3: S3Service,
  ) {}

  // 문자로 보내는 링크라 짧게: 6바이트 = 8글자 (경우의 수 약 281조 — 하나씩 넣어 맞히기는 사실상 불가능).
  // 고객 휴대폰 말풍선에서 링크가 한 줄에 들어가도록 줄였다 (2026-12-15).
  // 예전 32·11글자 링크도 그대로 열린다. 겹치면 DB UNIQUE 로 저장이 막힌다.
  private generateToken(): string {
    return randomBytes(6).toString('base64url');
  }

  async create(userId: string, customerId: string): Promise<PreSurvey> {
    const customer = await this.customers.findOne({ where: { id: customerId, user_id: userId } });
    if (!customer) throw new NotFoundException('고객을 찾을 수 없습니다');

    const survey = this.repo.create({
      user_id: userId,
      customer_id: customerId,
      token: this.generateToken(),
      answers: {},
    });
    return this.repo.save(survey);
  }

  async findByCustomer(userId: string, customerId: string): Promise<PreSurvey[]> {
    return this.repo.find({
      where: { user_id: userId, customer_id: customerId },
      order: { created_at: 'DESC' },
    });
  }

  async findOneByIdForOwner(
    userId: string,
    id: string,
  ): Promise<{ survey: PreSurvey; photoDisplayUrls: Record<string, string> }> {
    const survey = await this.repo.findOne({ where: { id, user_id: userId } });
    if (!survey) throw new NotFoundException('사전설문지를 찾을 수 없습니다');
    const photoDisplayUrls = await this.buildPhotoDisplayUrls(survey.answers);
    return { survey, photoDisplayUrls };
  }

  async findByToken(
    token: string,
  ): Promise<{ survey: PreSurvey; customer: Customer; photoDisplayUrls: Record<string, string> }> {
    const survey = await this.repo.findOne({ where: { token } });
    if (!survey) throw new NotFoundException('사전설문지를 찾을 수 없습니다');
    const customer = await this.customers.findOne({ where: { id: survey.customer_id } });
    if (!customer) throw new NotFoundException('고객을 찾을 수 없습니다');
    const photoDisplayUrls = await this.buildPhotoDisplayUrls(survey.answers);
    return { survey, customer, photoDisplayUrls };
  }

  private async buildPhotoDisplayUrls(answers: Record<string, unknown>): Promise<Record<string, string>> {
    const PHOTO_KEYS = ['facePhotos', 'preferredHairPhotos', 'dislikedHairPhotos', 'bodyPhotos'];
    const rawUrls = new Set<string>();
    for (const key of PHOTO_KEYS) {
      const arr = answers?.[key];
      if (Array.isArray(arr)) {
        for (const u of arr) if (typeof u === 'string' && u) rawUrls.add(u);
      }
    }
    const entries = await Promise.all(
      Array.from(rawUrls).map(async (url) => [url, await this.s3.createDownloadPresignedUrl(url)] as const),
    );
    return Object.fromEntries(entries);
  }

  async saveAnswers(token: string, answers: Record<string, unknown>, submit = false): Promise<PreSurvey> {
    const survey = await this.repo.findOne({ where: { token } });
    if (!survey) throw new NotFoundException('사전설문지를 찾을 수 없습니다');
    // 화면에서도 '제출 후 수정 불가' 로 안내한다 — 디자이너가 본 답이 나중에 바뀌지 않게
    if (survey.filled_at) throw new BadRequestException('이미 제출된 사전설문지입니다');
    // 공개 엔드포인트라 토큰만 있으면 호출할 수 있다. 사진은 이 설문 업로드 경로 것만 받는다 —
    // 읽을 때 우리 버킷 주소면 서명해 주므로 남의 사진 키를 끼워 넣지 못하게 (TODO S7)
    if (this.s3.disallowedKeys(answers, [`pre-surveys/${survey.customer_id}/`], survey.answers).length) {
      throw new BadRequestException('저장할 수 없는 사진 주소가 있습니다');
    }
    survey.answers = answers;
    if (submit) survey.filled_at = new Date();
    return this.repo.save(survey);
  }

  async remove(userId: string, id: string): Promise<void> {
    const survey = await this.repo.findOne({ where: { id, user_id: userId } });
    if (!survey) throw new NotFoundException('사전설문지를 찾을 수 없습니다');
    await this.repo.remove(survey);
  }

  async createUploadUrl(token: string, opts: { contentType: string; ext?: string; contentLength?: number }) {
    if (!opts.contentType?.startsWith('image/')) {
      throw new BadRequestException('이미지 파일만 업로드할 수 있습니다');
    }
    if (opts.contentLength != null && opts.contentLength > MAX_UPLOAD_BYTES) {
      throw new BadRequestException(`이미지 크기가 너무 큽니다 (최대 ${MAX_UPLOAD_BYTES / (1024 * 1024)}MB)`);
    }
    const survey = await this.repo.findOne({ where: { token } });
    if (!survey) throw new NotFoundException('사전설문지를 찾을 수 없습니다');
    if (survey.filled_at) throw new BadRequestException('이미 제출된 사전설문지입니다');

    const ext = (opts.ext || extFromContentType(opts.contentType)).replace('.', '');
    const key = `pre-surveys/${survey.customer_id}/${randomUUID()}.${ext}`;
    return this.s3.createUploadPresignedUrl({ key, contentType: opts.contentType });
  }
}

function extFromContentType(contentType: string): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/heic': 'heic',
    'image/heif': 'heif',
  };
  return map[contentType.toLowerCase()] || 'bin';
}
