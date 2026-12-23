const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const COOKIE_NAME = "auth_token";
const TOKEN_TTL = process.env.JWT_EXPIRES_IN || "1d";

const getTokenLifetimeMs = () => {
  const match = /^([1-9]\d*)(s|m|h|d)$/.exec(TOKEN_TTL);
  if (!match) {
    throw new Error("JWT_EXPIRES_IN must be a positive number followed by s, m, h, or d.");
  }

  const unitsInMs = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  const lifetime = Number(match[1]) * unitsInMs[match[2]];

  if (!Number.isSafeInteger(lifetime)) {
    throw new Error("JWT_EXPIRES_IN is too large.");
  }

  return lifetime;
};

const getCookieOptions = ({ includeMaxAge = true } = {}) => {
  const isProduction = process.env.NODE_ENV === "production";

  const options = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
  };

  if (includeMaxAge) {
    options.maxAge = getTokenLifetimeMs();
  }

  return options;
};

const getJwtSecret = () => {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be set to a value of at least 32 characters.");
  }

  return process.env.JWT_SECRET;
};

const createToken = (user) =>
  jwt.sign({ tokenVersion: user.tokenVersion || 0 }, getJwtSecret(), {
    subject: user._id.toString(),
    expiresIn: TOKEN_TTL,
  });

const publicUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
});

exports.register = async (req, res) => {
  const { name, email, password } = req.body || {};
  const normalizedName = typeof name === "string" ? name.trim() : "";
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!normalizedName || !normalizedEmail || typeof password !== "string" || !password) {
    return res.status(400).json({
      success: false,
      message: "Name, email, and password are required.",
    });
  }

  if (
    normalizedName.length > 100 ||
    normalizedEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    Buffer.byteLength(password, "utf8") < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid name, email, and password (8-72 bytes).",
    });
  }

  getJwtSecret();
  getTokenLifetimeMs();
  const passwordHash = await bcrypt.hash(password, 12);

  try {
    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: passwordHash,
    });
    const token = createToken(user);

    res.cookie(COOKIE_NAME, token, getCookieOptions());
    return res.status(201).json({
      success: true,
      data: { user: publicUser(user) },
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    throw error;
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!normalizedEmail || typeof password !== "string" || !password) {
    return res.status(400).json({
      success: false,
      message: "Email and password are required.",
    });
  }

  getJwtSecret();
  getTokenLifetimeMs();
  const user = await User.findOne({ email: normalizedEmail }).select("+password");
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password.",
    });
  }

  const token = createToken(user);
  res.cookie(COOKIE_NAME, token, getCookieOptions());
  return res.status(200).json({
    success: true,
    data: { user: publicUser(user) },
  });
};

exports.logout = async (req, res) => {
  const token = req.cookies && req.cookies[COOKIE_NAME];

  if (token) {
    let payload;
    try {
      payload = jwt.verify(token, getJwtSecret());
    } catch (error) {
      if (!(error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError)) {
        throw error;
      }
    }

    const tokenVersion =
      payload && Number.isSafeInteger(payload.tokenVersion)
        ? payload.tokenVersion
        : 0;
    if (
      payload &&
      typeof payload === "object" &&
      typeof payload.sub === "string" &&
      tokenVersion >= 0
    ) {
      await User.updateOne(
        { _id: payload.sub, tokenVersion },
        { $inc: { tokenVersion: 1 } },
      );
    }
  }

  const clearOptions = getCookieOptions({ includeMaxAge: false });
  res.clearCookie(COOKIE_NAME, clearOptions);
  return res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
};

exports.me = (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: publicUser(req.user) },
  });
};

exports.updateMe = async (req, res) => {
  const updates = req.body;
  if (
    !updates ||
    typeof updates !== "object" ||
    Array.isArray(updates) ||
    Object.keys(updates).length === 0
  ) {
    return res.status(400).json({
      success: false,
      message: "Profile data must include at least one supported field.",
    });
  }

  const unsupportedFields = Object.keys(updates).filter(
    (field) => field !== "name" && field !== "email",
  );
  if (unsupportedFields.length > 0) {
    return res.status(400).json({
      success: false,
      message: `Unsupported profile field: ${unsupportedFields[0]}.`,
    });
  }

  const profileUpdates = {};
  if (Object.prototype.hasOwnProperty.call(updates, "name")) {
    if (
      typeof updates.name !== "string" ||
      !updates.name.trim() ||
      updates.name.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Name must be a non-empty string of 100 characters or fewer.",
      });
    }

    profileUpdates.name = updates.name.trim();
  }

  if (Object.prototype.hasOwnProperty.call(updates, "email")) {
    const email =
      typeof updates.email === "string"
        ? updates.email.trim().toLowerCase()
        : "";
    if (
      !email ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address of 254 characters or fewer.",
      });
    }

    profileUpdates.email = email;
  }

  Object.assign(req.user, profileUpdates);

  try {
    await req.user.save();
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    throw error;
  }

  return res.status(200).json({
    success: true,
    data: { user: publicUser(req.user) },
  });
};

exports.changePassword = async (req, res) => {
  const updates = req.body;
  if (
    !updates ||
    typeof updates !== "object" ||
    Array.isArray(updates) ||
    Object.keys(updates).length === 0
  ) {
    return res.status(400).json({
      success: false,
      message: "Current and new passwords are required.",
    });
  }

  const unsupportedFields = Object.keys(updates).filter(
    (field) => field !== "currentPassword" && field !== "newPassword",
  );
  if (unsupportedFields.length > 0) {
    return res.status(400).json({
      success: false,
      message: `Unsupported password field: ${unsupportedFields[0]}.`,
    });
  }

  const { currentPassword, newPassword } = updates;
  if (
    typeof currentPassword !== "string" ||
    !currentPassword ||
    typeof newPassword !== "string" ||
    !newPassword
  ) {
    return res.status(400).json({
      success: false,
      message: "Current and new passwords are required.",
    });
  }

  if (
    Buffer.byteLength(newPassword, "utf8") < 8 ||
    Buffer.byteLength(newPassword, "utf8") > 72
  ) {
    return res.status(400).json({
      success: false,
      message: "New password must be 8-72 bytes.",
    });
  }

  const user = await User.findOne({ _id: req.user._id }).select("+password");
  if (!user) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  if (!(await bcrypt.compare(currentPassword, user.password))) {
    return res.status(400).json({
      success: false,
      message: "Current password is incorrect.",
    });
  }

  if (await bcrypt.compare(newPassword, user.password)) {
    return res.status(400).json({
      success: false,
      message: "New password must be different from the current password.",
    });
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const result = await User.updateOne(
    { _id: req.user._id, tokenVersion: req.user.tokenVersion || 0 },
    { $set: { password: passwordHash }, $inc: { tokenVersion: 1 } },
  );

  if (result.matchedCount === 0) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  return res.status(200).json({
    success: true,
    message: "Password changed successfully.",
  });
};
