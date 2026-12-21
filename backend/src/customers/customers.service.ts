import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { Customer } from './customers.entity';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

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
    return this.repo.find({
      where: { user_id: userId },
      order: { created_at: 'DESC' },
    });
  }

  async findOne(userId: string, id: string): Promise<Customer> {
    const customer = await this.repo.findOne({
      where: { id, user_id: userId },
    });
    if (!customer) throw new NotFoundException('고객을 찾을 수 없습니다');
    return customer;
  }

  async findByPhone(userId: string, phone: string): Promise<Customer | null> {
    return this.repo.findOne({ where: { user_id: userId, phone } });
  }

  async create(userId: string, dto: CreateCustomerDto): Promise<Customer> {
    // 같은 연락처가 이미 있으면 DB 가 거부해 '서버 오류' 로만 보인다 → 누구와 겹치는지 알려준다
    if (dto.phone) {
      const other = await this.findByPhone(userId, dto.phone);
      if (other) {
        throw new ConflictException(
          `이미 등록된 연락처입니다 (${other.name} 고객)`,
        );
      }
    }
    const customer = this.repo.create({ ...dto, user_id: userId });
    return this.repo.save(customer);
  }

  async upsertByPhone(
    userId: string,
    dto: CreateCustomerDto,
  ): Promise<Customer> {
    if (dto.phone) {
      const existing = await this.findByPhone(userId, dto.phone);
      if (existing) {
        Object.assign(existing, dto);
        return this.repo.save(existing);
      }
    }
    return this.create(userId, dto);
  }

  // 고객 정보 수정 (예: 성별을 잘못 골랐을 때). 보낸 항목만 바꾼다.
  async update(
    userId: string,
    id: string,
    dto: UpdateCustomerDto,
  ): Promise<Customer> {
    const customer = await this.findOne(userId, id);
    // 연락처를 바꿀 때 내 다른 고객과 겹치면 DB 가 거부하므로 미리 알려준다
    if (dto.phone && dto.phone !== customer.phone) {
      const other = await this.findByPhone(userId, dto.phone);
      if (other && other.id !== id) {
        throw new ConflictException(
          `이미 등록된 연락처입니다 (${other.name} 고객)`,
        );
      }
    }
    Object.assign(customer, dto);
    return this.repo.save(customer);
  }

  async remove(userId: string, id: string): Promise<void> {
    const customer = await this.findOne(userId, id);
    await this.repo.remove(customer);
  }
}
