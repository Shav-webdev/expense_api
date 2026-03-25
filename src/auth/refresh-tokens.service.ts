import { createHash, randomBytes } from 'crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { RefreshToken } from './entities/refresh-token.entity';

function hashRefreshToken(raw: string): string {
  return createHash('sha256').update(raw, 'utf8').digest('hex');
}

@Injectable()
export class RefreshTokensService {
  constructor(
    @InjectRepository(RefreshToken)
    private readonly refreshRepo: Repository<RefreshToken>,
    private readonly config: ConfigService,
  ) {}

  private ttlMs(): number {
    const days = parseInt(this.config.get<string>('REFRESH_TOKEN_TTL_DAYS', '30'), 10);
    return Math.max(1, days) * 24 * 60 * 60 * 1000;
  }

  async createForUser(userId: string): Promise<{ rawToken: string }> {
    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = hashRefreshToken(rawToken);
    const expiresAt = new Date(Date.now() + this.ttlMs());
    await this.refreshRepo.save(this.refreshRepo.create({ userId, tokenHash, expiresAt }));
    return { rawToken };
  }

  /**
   * Validates refresh token, revokes it, issues a new one (rotation).
   */
  async rotate(rawToken: string): Promise<{
    userId: string;
    email: string;
    newRawToken: string;
  } | null> {
    const tokenHash = hashRefreshToken(rawToken);
    const row = await this.refreshRepo.findOne({
      where: { tokenHash },
      relations: { user: true },
    });
    if (!row || row.expiresAt.getTime() < Date.now()) {
      return null;
    }
    await this.refreshRepo.remove(row);
    const { rawToken: newRawToken } = await this.createForUser(row.userId);
    return {
      userId: row.userId,
      email: row.user.email,
      newRawToken,
    };
  }

  async revoke(rawToken: string): Promise<void> {
    const tokenHash = hashRefreshToken(rawToken);
    await this.refreshRepo.delete({ tokenHash });
  }

  /** Optional housekeeping (e.g. cron). */
  async deleteExpired(): Promise<void> {
    await this.refreshRepo.delete({ expiresAt: LessThan(new Date()) });
  }
}
