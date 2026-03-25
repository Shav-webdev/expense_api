import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class RefreshSessionDto {
  @ApiProperty({
    example: 'a1b2c3…',
    description: 'Opaque refresh token from login/register',
  })
  @IsString()
  @MinLength(64)
  refresh_token: string;
}
