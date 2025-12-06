
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';
import { UsersService } from '../users/users.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private usersService: UsersService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'secretKey', // Nên để trong env
    });
  }

  async validate(payload: any) {
    // Có thể fetch lại user từ DB để check trạng thái mới nhất (ví dụ bị ban sau khi login)
    const user = await this.usersService.findById(payload.sub);
    if (!user || !user.isApproved) {
        return null; // Token hợp lệ nhưng user bị khóa/xóa thì từ chối
    }
    return { userId: payload.sub, email: payload.email, role: payload.role };
  }
}
