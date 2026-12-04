import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { AppError } from "../errors.js";
import { userRepository } from "../repositories/userRepository.js";

const publicUser = (u) => ({
  id: u.id,
  fullName: u.fullName,
  email: u.email,
  role: u.role,
  lineId: u.lineId,
});

export function createAuthService(repo) {
  return {
    async login(email, password) {
      const user = await repo.findByEmail(email.toLowerCase());
      const ok = user && (await bcrypt.compare(password, user.passwordHash));
      if (!ok) throw new AppError(401, "Невірний email або пароль");

      const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
        expiresIn: "8h",
      });
      return { token, user: publicUser(user) };
    },

    async getUserByToken(token) {
      if (!token) throw new AppError(401, "Потрібна автентифікація");

      let payload;
      try {
        payload = jwt.verify(token, process.env.JWT_SECRET);
      } catch {
        throw new AppError(401, "Сесія недійсна або закінчилась");
      }

      const user = await repo.findActiveById(payload.sub);
      if (!user) throw new AppError(401, "Користувача не знайдено");
      return publicUser(user);
    },
  };
}

export const authService = createAuthService(userRepository);
