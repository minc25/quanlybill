
import { Injectable, UnauthorizedException, ForbiddenException, ConflictException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { LoginDto, RegisterDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.usersService.findOneByEmail(email);
    if (user && user.passwordHash) {
      const isMatch = await bcrypt.compare(pass, user.passwordHash);
      if (isMatch) {
        const { passwordHash, ...result } = user;
        return result;
      }
    }
    return null;
  }

  async login(user: any) {
    // GATEKEEPER LOGIC: Check approval status
    if (!user.isApproved) {
      throw new ForbiddenException('ACCOUNT_NOT_APPROVED');
    }

    const payload = { email: user.email, sub: user.id, role: user.role };
    return {
      access_token: this.jwtService.sign(payload),
      user: user,
    };
  }

  async register(registerDto: RegisterDto) {
    const existingUser = await this.usersService.findOneByEmail(registerDto.email);
    if (existingUser) {
      throw new ConflictException('Email already exists');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(registerDto.password, salt);

    const newUser = await this.usersService.createUser({
      email: registerDto.email,
      fullName: registerDto.fullName,
      passwordHash: passwordHash,
      role: 'USER',
      isApproved: false, // Default is false
      avatarUrl: `https://ui-avatars.com/api/?name=${registerDto.fullName}&background=random`,
    });

    const { passwordHash: _, ...result } = newUser;
    return result;
  }
}
