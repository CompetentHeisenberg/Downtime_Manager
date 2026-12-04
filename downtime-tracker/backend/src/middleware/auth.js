import { authService } from "../services/authService.js";

export async function authenticate(req, res, next) {
  req.user = await authService.getUserByToken(req.cookies?.token);
  next();
}
