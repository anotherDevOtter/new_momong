import { IsString, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateStoreNameDto {
  @ApiProperty({ example: '메르시모몽 강남점', maxLength: 100 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1, { message: '매장명을 입력해 주세요' })
  @MaxLength(100, { message: '매장명은 100자 이내로 입력해 주세요' })
  storeName: string;
}
