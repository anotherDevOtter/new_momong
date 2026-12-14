import { Controller, Post, Get, Patch, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { AdminGuard } from './admin.guard';
import { RateLimit } from '../common/decorators/rate-limit.decorator';
import { UpdateStoreNameDto } from './dto/update-store-name.dto';
import { INSIGHT_PERIODS, type InsightPeriod } from './admin-insights';

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Post('auth/login')
  @RateLimit(10, 1)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '어드민 로그인' })
  @ApiBody({ schema: { properties: { email: { type: 'string' }, password: { type: 'string' } } } })
  async login(@Body('email') email: string, @Body('password') password: string) {
    const result = await this.adminService.login(email, password);
    return { data: result };
  }

  @Get('users')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '전체 유저 목록 조회 (어드민)' })
  async getUsers() {
    const users = await this.adminService.getUsers();
    return { data: users };
  }

  @Patch('users/:id/approve')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '유저 승인' })
  async approveUser(@Param('id') id: string) {
    return this.adminService.updateStatus(id, 'approved');
  }

  @Patch('users/:id/reject')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '유저 거절' })
  async rejectUser(@Param('id') id: string) {
    return this.adminService.updateStatus(id, 'rejected');
  }

  @Patch('users/:id/store-name')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '매장명 수정' })
  async updateStoreName(@Param('id') id: string, @Body() dto: UpdateStoreNameDto) {
    const result = await this.adminService.updateStoreName(id, dto.storeName);
    return { data: result };
  }

  @Get('treatment-photos')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '시술 전후 사진 목록 — 보정본과 원본 (어드민)' })
  async getTreatmentPhotos(@Query('page') page?: string) {
    const result = await this.adminService.getTreatmentPhotos(Number(page) || 1);
    return { data: result };
  }

  @Get('stats')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '통계 조회 (어드민)' })
  async getStats() {
    const stats = await this.adminService.getStats();
    return { data: stats };
  }

  @Get('stats/insights')
  @UseGuards(AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: '고객 통계 — 퍼스널컬러 · 골격 · 연령대 분포 (어드민)',
  })
  async getInsights(@Query('period') period?: string) {
    const p = INSIGHT_PERIODS.includes(period as InsightPeriod)
      ? (period as InsightPeriod)
      : '12m';
    const insights = await this.adminService.getInsights(p);
    return { data: insights };
  }
}
