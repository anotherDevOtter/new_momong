import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { User } from '../auth/users.entity';
import { Consultation } from '../consultations/consultations.entity';
import { AdminAccount } from './admin-account.entity';
import { S3Service } from '../storage/s3.service';
import {
  buildInsights,
  type InsightPeriod,
  type InsightRow,
  type InsightsResult,
} from './admin-insights';

const DEFAULT_ADMIN_EMAIL = 'admin@momong.com';
const DEFAULT_ADMIN_PASSWORD = '!Password1234';
const TREATMENT_PHOTOS_PER_PAGE = 20;

@Injectable()
export class AdminService implements OnModuleInit {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @InjectRepository(Consultation)
    private readonly consultationsRepo: Repository<Consultation>,
    @InjectRepository(AdminAccount)
    private readonly adminAccountsRepo: Repository<AdminAccount>,
    private readonly jwtService: JwtService,
    private readonly s3: S3Service,
  ) {}

  async onModuleInit(): Promise<void> {
    const count = await this.adminAccountsRepo.count();
    if (count > 0) return;

    const email = process.env.ADMIN_SEED_EMAIL || DEFAULT_ADMIN_EMAIL;
    const password = process.env.ADMIN_SEED_PASSWORD || DEFAULT_ADMIN_PASSWORD;

    const password_hash = await bcrypt.hash(password, 10);
    await this.adminAccountsRepo.save(this.adminAccountsRepo.create({ email, password_hash }));

    this.logger.warn(
      `기본 어드민 계정이 생성되었습니다: ${email} / ${password} (운영 환경에서는 반드시 변경)`,
    );
  }

  async login(email: string, password: string) {
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;

    // 환경변수 어드민 계정 확인
    if (adminEmail && adminPassword && email === adminEmail && password === adminPassword) {
      const token = this.jwtService.sign({ sub: 'admin', email, admin: true });
      return { token };
    }

    // DB 어드민 계정 확인
    const adminAccount = await this.adminAccountsRepo.findOne({ where: { email } });
    if (adminAccount && await bcrypt.compare(password, adminAccount.password_hash)) {
      const token = this.jwtService.sign({ sub: adminAccount.id, email, admin: true });
      return { token };
    }

    throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다');
  }

  async getUsers() {
    const users = await this.usersRepo.find({ order: { created_at: 'DESC' } });

    const counts = await this.consultationsRepo
      .createQueryBuilder('c')
      .select('c.user_id', 'userId')
      .addSelect('COUNT(*)', 'count')
      .groupBy('c.user_id')
      .getRawMany();

    const countMap = new Map(counts.map((r) => [r.userId, parseInt(r.count)]));

    return users.map((u) => ({
      id: u.id,
      email: u.email,
      storeName: u.store_name,
      ownerName: u.owner_name,
      phone: u.phone,
      status: u.status,
      createdAt: u.created_at,
      consultationCount: countMap.get(u.id) || 0,
    }));
  }

  async updateStatus(userId: string, status: 'approved' | 'rejected') {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('유저를 찾을 수 없습니다');
    user.status = status;
    await this.usersRepo.save(user);
    return { success: true };
  }

  async updateStoreName(userId: string, storeName: string) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('유저를 찾을 수 없습니다');
    user.store_name = storeName;
    await this.usersRepo.save(user);
    return { id: user.id, storeName: user.store_name };
  }

  async getTreatmentPhotos(page: number) {
    const current = Math.max(1, Math.floor(page));
    const [rows, total] = await this.consultationsRepo
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.user', 'u')
      .where(`c.client_info #>> '{threeWay,treatmentPhotos,before}' IS NOT NULL`)
      .orWhere(`c.client_info #>> '{threeWay,treatmentPhotos,after}' IS NOT NULL`)
      .orderBy('c.created_at', 'DESC')
      .skip((current - 1) * TREATMENT_PHOTOS_PER_PAGE)
      .take(TREATMENT_PHOTOS_PER_PAGE)
      .getManyAndCount();

    const items = await Promise.all(
      rows.map(async (c) => {
        const { treatmentPhotos = {}, treatmentPhotoOriginals = {} } = c.client_info?.threeWay ?? {};
        const slot = (key: 'before' | 'after') => ({
          shown: treatmentPhotos[key] ?? null,
          original: treatmentPhotoOriginals[key] ?? null,
        });
        return {
          id: c.id,
          visitDate: c.visit_date,
          storeName: c.user?.store_name ?? '',
          designerName: c.designer_name,
          customerName: c.client_info?.name ?? '',
          ...(await this.s3.refreshOwnUrls({ before: slot('before'), after: slot('after') })),
        };
      }),
    );

    return { items, total, page: current, perPage: TREATMENT_PHOTOS_PER_PAGE };
  }

  async getStats() {
    const [totalUsers, pendingUsers, approvedUsers, rejectedUsers, totalConsultations] =
      await Promise.all([
        this.usersRepo.count(),
        this.usersRepo.count({ where: { status: 'pending' } }),
        this.usersRepo.count({ where: { status: 'approved' } }),
        this.usersRepo.count({ where: { status: 'rejected' } }),
        this.consultationsRepo.count(),
      ]);

    return { totalUsers, pendingUsers, approvedUsers, rejectedUsers, totalConsultations };
  }

  /**
   * 고객 통계 — 퍼스널컬러 · 골격 · 연령대 등 분포.
   * client_info 에는 얼굴 분석 원본 같은 큰 값도 들어 있어서 통째로 읽지 않고,
   * 통계에 필요한 값만 DB 에서 뽑아 온다. 묶는 계산은 buildInsights (순수 함수).
   */
  async getInsights(period: InsightPeriod): Promise<InsightsResult> {
    const tw = `c.client_info -> 'threeWay'`;
    const raw = await this.consultationsRepo
      .createQueryBuilder('c')
      .leftJoin('c.user', 'u')
      .select('c.user_id', 'userId')
      .addSelect('u.store_name', 'storeName')
      .addSelect('c.customer_id', 'customerId')
      .addSelect('c.created_at', 'createdAt')
      .addSelect(`c.client_info ->> 'course'`, 'course')
      .addSelect(`c.client_info ->> 'gender'`, 'gender')
      .addSelect(`c.client_info ->> 'ageGroup'`, 'ageGroup')
      .addSelect(`${tw} -> 'personalColor' ->> 'season'`, 'season')
      .addSelect(
        `COALESCE(${tw} -> 'personalColor' ->> 'undertone', ${tw} -> 'personalColor' ->> 'baseTone')`,
        'undertone',
      )
      .addSelect(`${tw} -> 'skeleton' ->> 'type'`, 'skeletonType')
      .addSelect(
        `COALESCE(${tw} -> 'finalImageType' ->> 'ko', ${tw} -> 'consultData' -> 'finalImageType' ->> 'ko',
                  ${tw} -> 'finalImageType' ->> 'en', ${tw} -> 'consultData' -> 'finalImageType' ->> 'en')`,
        'imageType',
      )
      .addSelect(
        `COALESCE(jsonb_typeof(${tw} -> 'draft') = 'object', false)`,
        'isDraft',
      )
      .getRawMany<
        Omit<InsightRow, 'createdAt'> & { createdAt: Date | string }
      >();

    const rows: InsightRow[] = raw.map((r) => ({
      ...r,
      createdAt: new Date(r.createdAt),
      isDraft: !!r.isDraft,
    }));
    return buildInsights(rows, period);
  }
}
