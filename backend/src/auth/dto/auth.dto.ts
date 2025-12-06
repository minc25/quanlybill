
export class LoginDto {
  email: string;
  passwordHash: string;
}

export class RegisterDto {
  email: string;
  password: string;
  fullName: string;
}
