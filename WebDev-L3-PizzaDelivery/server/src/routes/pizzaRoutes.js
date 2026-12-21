import { Router } from "express";
import { getPizza, listPizzas } from "../controllers/pizzaController.js";

const router = Router();

router.get("/", listPizzas);
router.get("/:idOrSlug", getPizza);

export default router;
