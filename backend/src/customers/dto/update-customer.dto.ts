import { PartialType } from '@nestjs/swagger';
import { CreateCustomerDto } from './create-customer.dto';

// 고객 정보 수정 — 등록 때와 같은 항목을 원하는 것만 골라 보낸다 (예: 성별만)
export class UpdateCustomerDto extends PartialType(CreateCustomerDto) {}
