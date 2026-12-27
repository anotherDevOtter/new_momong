import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes } from 'crypto';
import * as bcrypt from 'bcrypt';
import { ConsultationShare } from './shares.entity';
import { Consultation } from '../consultations/consultations.entity';
import { S3Service } from '../storage/s3.service';
import { OsSyncService } from '../os-sync/os-sync.service';

/** 매장 내부용 값은 공유 링크로 내보내지 않는다 — 시술 사진 원본(보정본만 공유), 퍼스널컬러 자동 분석 기록 */
function withoutInternals(clientInfo: Record<string, any>) {
  if (!clientInfo?.threeWay) return clientInfo;
  const { treatmentPhotoOriginals: _originals, ...threeWay } = clientInfo.threeWay;
  if (threeWay.personalColor) {
    const { auto: _auto, ...personalColor } = threeWay.personalColor;
    threeWay.personalColor = personalColor;
  }
  return { ...clientInfo, threeWay };
}

@Injectable()
export class SharesService {
  constructor(
    @InjectRepository(ConsultationShare)
    private readonly shareRepo: Repository<ConsultationShare>,
    @InjectRepository(Consultation)
    private readonly consultationRepo: Repository<Consultation>,
    private readonly s3: S3Service,
    private readonly osSync: OsSyncService,
  ) {}

  async createShare(
    consultationId: string,
    password: string,
    userId: string,
  ): Promise<{ token: string }> {
    const consultation = await this.consultationRepo.findOne({
      where: { id: consultationId, user_id: userId },
    });
    if (!consultation) throw new NotFoundException('컨설팅을 찾을 수 없습니다');

    if (typeof password !== 'string' || !password) {
      throw new BadRequestException('비밀번호를 입력해 주세요');
    }
    const token = randomBytes(32).toString('hex');
    const password_hash = await bcrypt.hash(password, 10);

    // 기존 share 있으면 삭제 후 새로 생성 (새 링크 준비가 끝난 뒤에 지운다)
    await this.shareRepo.delete({ consultation_id: consultationId });

    const share = this.shareRepo.create({
      token,
      consultation_id: consultationId,
      password_hash,
      password_plain: password,
    });
    await this.shareRepo.save(share);
    this.osSync.pushConsultation(consultationId); // 모몽 OS 고객 기록에 리포트 링크도

    return { token };
  }

  async getShareByConsultation(consultationId: string, userId: string) {
    const consultation = await this.consultationRepo.findOne({
      where: { id: consultationId, user_id: userId },
    });
    if (!consultation) throw new NotFoundException('컨설팅을 찾을 수 없습니다');

    const share = await this.shareRepo.findOne({
      where: { consultation_id: consultationId },
    });
    if (!share) return null;

    const baseUrl = process.env.FRONTEND_URL || '';
    return {
      token: share.token,
      password: share.password_plain,
      url: baseUrl ? `${baseUrl}/share/${share.token}` : `/share/${share.token}`,
    };
  }

  async verifyAndGetConsultation(token: string, password: string) {
    const share = await this.shareRepo.findOne({
      where: { token },
      relations: ['consultation'],
    });
    if (!share) throw new NotFoundException('링크를 찾을 수 없습니다');

    if (share.expires_at && share.expires_at < new Date()) {
      throw new UnauthorizedException('만료된 링크입니다');
    }

    const isValid =
      typeof password === 'string' && (await bcrypt.compare(password, share.password_hash));
    if (!isValid) throw new UnauthorizedException('비밀번호가 올바르지 않습니다');

    const c = share.consultation;
    return {
      id: c.id,
      visitDate: c.visit_date,
      designerName: c.designer_name,
      afterNote: c.after_note,
      clientInfo: await this.s3.refreshOwnUrls(withoutInternals(c.client_info)),
      todayKeyword: c.today_keyword,
      fashionStyle: c.fashion_style,
      faceImageType: c.face_image_type,
      hairCondition: c.hair_condition,
      hairStyleProposal: c.hair_style_proposal,
      todayDesign: c.today_design,
      nextDirection: c.next_direction,
      designCycleGuide: c.design_cycle_guide,
    };
  }
}
