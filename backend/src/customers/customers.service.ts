import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { Customer } from './customers.entity';
import { CreateCustomerDto } from './dto/create-customer.dto';

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer)
    private readonly repo: Repository<Customer>,
  ) {}

  async findAll(userId: string, query?: string): Promise<Customer[]> {
    if (query) {
      return this.repo.find({
        where: [
          { user_id: userId, name: Like(`%${query}%`) },
          { user_id: userId, phone: Like(`%${query}%`) },
        ],
        order: { created_at: 'DESC' },
      });
    }
    return this.repo.find({ where: { user_id: userId }, order: { created_at: 'DESC' } });
  }

  async findOne(userId: string, id: string): Promise<Customer> {
    const customer = await this.repo.findOne({ where: { id, user_id: userId } });
    if (!customer) throw new NotFoundException('고객을 찾을 수 없습니다');
    return customer;
  }

  async findByPhone(userId: string, phone: string): Promise<Customer | null> {
    return this.repo.findOne({ where: { user_id: userId, phone } });
  }

  async create(userId: string, dto: CreateCustomerDto): Promise<Customer> {
    // (user_id, phone) 은 unique 인덱스라, 같은 연락처로 다시 등록하면 DB 가 거부해 500 이 났다.
    // 미리 확인해서 이유를 알 수 있는 409 로 돌려준다.
    if (dto.phone) {
      const existing = await this.findByPhone(userId, dto.phone);
      if (existing) {
        throw new ConflictException(
          `이미 등록된 연락처입니다 (${existing.name} 고객)`,
        );
      }
    }
    const customer = this.repo.create({ ...dto, user_id: userId });
    try {
      return await this.repo.save(customer);
    } catch (e) {
      // 동시에 두 번 눌러 위 확인을 둘 다 통과한 경우 — Postgres unique 위반(23505)
      if ((e as { code?: string })?.code === '23505') {
        throw new ConflictException('이미 등록된 연락처입니다');
      }
      throw e;
    }
  }

  async upsertByPhone(userId: string, dto: CreateCustomerDto): Promise<Customer> {
    if (dto.phone) {
      const existing = await this.findByPhone(userId, dto.phone);
      if (existing) {
        Object.assign(existing, dto);
        return this.repo.save(existing);
      }
    }
    return this.create(userId, dto);
  }

  async remove(userId: string, id: string): Promise<void> {
    const customer = await this.findOne(userId, id);
    await this.repo.remove(customer);
  }
}
