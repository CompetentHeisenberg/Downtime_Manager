import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { referenceService } from "../services/referenceService.js";

const router = Router();
router.use(authenticate);

router.get("/", async (req, res) => {
  res.json(await referenceService.getAll());
});

export default router;
