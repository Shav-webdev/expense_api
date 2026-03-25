import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { JwtPayload } from './jwt-payload.interface';
import { RefreshTokensService } from './refresh-tokens.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly refreshTokensService: RefreshTokensService,
  ) {}

  async register(email: string, password: string) {
    const existing = await this.usersService.findByEmail(email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }
    const user = await this.usersService.create(email, password);
    return this.issueTokens(user.id, user.email);
  }

  async login(email: string, password: string) {
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const ok = await this.usersService.validatePassword(user, password);
    if (!ok) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.issueTokens(user.id, user.email);
  }

  async refresh(refreshToken: string) {
    const rotated = await this.refreshTokensService.rotate(refreshToken);
    if (!rotated) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    const payload: JwtPayload = {
      sub: rotated.userId,
      email: rotated.email,
    };
    return {
      access_token: this.jwtService.sign(payload),
      refresh_token: rotated.newRawToken,
      user: { id: rotated.userId, email: rotated.email },
    };
  }

  async logout(refreshToken: string): Promise<void> {
    await this.refreshTokensService.revoke(refreshToken);
  }

  private async issueTokens(userId: string, email: string) {
    const payload: JwtPayload = { sub: userId, email };
    const { rawToken } = await this.refreshTokensService.createForUser(userId);
    return {
      access_token: this.jwtService.sign(payload),
      refresh_token: rawToken,
      user: { id: userId, email },
    };
  }
}
