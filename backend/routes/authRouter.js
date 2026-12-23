const express = require("express");
const authController = require("../controllers/authController");
const authenticate = require("../middleware/authenticate");

const authRouter = express.Router();

authRouter.post("/register", authController.register);
authRouter.post("/login", authController.login);
authRouter.post("/logout", authController.logout);
authRouter.get("/me", authenticate, authController.me);
authRouter.patch("/me", authenticate, authController.updateMe);
authRouter.patch("/me/password", authenticate, authController.changePassword);

module.exports = authRouter;
