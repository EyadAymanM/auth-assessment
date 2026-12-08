import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { extractRequestMeta } from '../common/utils/request-meta.util';
import { AuthService } from './auth.service';
import {
  AuthSessionResponseDto,
  ProfileResponseDto,
} from './dto/auth-response.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { SignInDto } from './dto/signin.dto';
import { SignUpDto } from './dto/signup.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from './guards/optional-jwt-auth.guard';
import { AuthenticatedUser } from './interfaces/auth-user.interface';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Register a new user account and start an authenticated session',
  })
  @ApiResponse({
    status: 201,
    description: 'User account created and session issued',
    type: AuthSessionResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 409, description: 'Email already registered' })
  async signUp(@Body() dto: SignUpDto, @Req() req: Request) {
    return this.authService.signUp(dto, extractRequestMeta(req));
  }

  @Post('signin')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @ApiOperation({
    summary: 'Sign in with email and password',
  })
  @ApiResponse({
    status: 200,
    description: 'Authenticated successfully',
    type: AuthSessionResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async signIn(@Body() dto: SignInDto, @Req() req: Request) {
    return this.authService.signIn(dto, extractRequestMeta(req));
  }

  @Post('google')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @ApiOperation({
    summary: 'Sign in or register using a Google Identity Services ID token',
  })
  @ApiResponse({
    status: 200,
    description: 'Authenticated with Google and session issued',
    type: AuthSessionResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or unverified Google token' })
  @ApiResponse({
    status: 409,
    description: 'Email already exists as an unverified local password account',
  })
  @ApiResponse({
    status: 503,
    description: 'Google Sign-In is not configured on this server',
  })
  async googleAuth(@Body() dto: GoogleAuthDto, @Req() req: Request) {
    return this.authService.signInWithGoogle(dto, extractRequestMeta(req));
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({
    summary: 'Rotate refresh token and obtain a new access token',
  })
  @ApiResponse({
    status: 200,
    description: 'Session refreshed with a new token pair',
    type: AuthSessionResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or revoked refresh token' })
  async refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refresh(dto, extractRequestMeta(req));
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get the authenticated user profile and active session summary',
  })
  @ApiResponse({
    status: 200,
    description: 'Authenticated user profile',
    type: ProfileResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized or revoked session' })
  async me(@CurrentUser() user: AuthenticatedUser, @Req() req: Request) {
    return this.authService.getProfile(user, extractRequestMeta(req));
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'End the current session immediately on the server',
    description:
      'Accepts either a valid Bearer access token or a valid refreshToken in the request body so sessions are still revoked in MongoDB after the short-lived access token expires.',
  })
  @ApiResponse({ status: 200, description: 'Current session revoked' })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid access/refresh token',
  })
  async logout(
    @Body() dto: LogoutDto,
    @Req() req: Request,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.authService.logout(user, dto, extractRequestMeta(req));
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Revoke all active sessions for the authenticated user',
  })
  @ApiResponse({ status: 200, description: 'All sessions revoked' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async logoutAll(@CurrentUser() user: AuthenticatedUser, @Req() req: Request) {
    return this.authService.logoutAll(user, extractRequestMeta(req));
  }
}
