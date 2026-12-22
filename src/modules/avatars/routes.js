"use strict";

import { Router } from "express";
import AvatarService from "./AvatarService.js";
import { requireUuidParams } from "../../middlewares/uuidParams.js";

// Monté avant la session : une image ne coûte qu'une requête SQL
const router = Router();

router.get("/avatars/:id.webp", requireUuidParams("id"), async (req, res, next) => {
  const image = await AvatarService.findImage(req.params.id);
  if (!image) return next();
  res.set("Cache-Control", "public, max-age=31536000, immutable").type("webp").send(image);
});

export default router;
