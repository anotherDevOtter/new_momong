import { Controller, Post, Get, Patch, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { SignupDto, LoginDto, FindIdDto, ResetPasswordDto, UpdateMeDto } from './dto/auth.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RateLimit } from '../common/decorators/rate-limit.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  @RateLimit(5, 10)
  @ApiOperation({ summary: '회원가입' })
  async signup(@Body() dto: SignupDto) {
    const result = await this.authService.signup(dto);
    return { success: true, data: result };
  }

  @Post('login')
  @RateLimit(20, 1)
  @ApiOperation({ summary: '로그인' })
  async login(@Body() dto: LoginDto) {
    const result = await this.authService.login(dto);
    return { success: true, data: result };
  }

  @Post('find-id')
  @RateLimit(5, 10)
  @ApiOperation({ summary: '아이디(이메일) 찾기 - 전화번호로 조회' })
  async findId(@Body() dto: FindIdDto) {
    const result = await this.authService.findId(dto);
    return { success: true, data: result };
  }

  @Post('reset-password')
  @RateLimit(5, 10)
  @ApiOperation({ summary: '비밀번호 재설정 - 이메일 · 대표명 · 전화번호 확인 후 바로 변경' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    const result = await this.authService.resetPassword(dto);
    return { success: true, data: result };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '내 정보 조회' })
  async getMe(@Request() req) {
    const result = await this.authService.getMe(req.user.id);
    return { success: true, data: result };
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '내 정보 수정 - 매장 이름' })
  async updateMe(@Request() req, @Body() dto: UpdateMeDto) {
    const result = await this.authService.updateMe(req.user.id, dto);
    return { success: true, data: result };
  }
}
