import { referenceRepository } from "../repositories/referenceRepository.js";

export const referenceService = {
  getAll: () => referenceRepository.getAll(),
};
