import ApiResponse from "../utils/ApiResponse.js";
import {
  registerUser,
  loginUser,
  getCurrentUser,
  changeUserPassword,
} from "../services/auth.service.js";
import {
  setSessionCookie,
  clearSessionCookie,
  readSessionCookie,
} from "../utils/sessionCookie.js";
import { verifyToken } from "../utils/token.js";
import { revokeSession, revokeAllSessions } from "../services/session.service.js";
import {
  recordFailedLogin,
  recordSuccessfulLogin,
} from "../middlewares/rateLimiter.middleware.js";

const register = async (req, res) => {
  const { email, password, laboratoryId } = req.body;

  const user = await registerUser({
    actor: req.user,
    email,
    password,
    laboratoryId,
  });

  const response = new ApiResponse(201, "User registered successfully.", {
    user,
  });

  return res.status(201).json(response);
};

const login = async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await loginUser({
      email,
      password,
      logoutOtherDevices: req.body.logoutOtherDevices === true,
      meta: {
        userAgent: req.headers["user-agent"],
        ipAddress: req.ip,
      },
    });
    recordSuccessfulLogin(req, email);
    setSessionCookie(res, result.token);

    // The token is only sent as the httpOnly cookie, never in the body page scripts can read.
    const response = new ApiResponse(200, "Login successful.", {
      user: result.user,
    });

    return res.status(200).json(response);
  } catch (error) {
    if (error?.statusCode === 401) {
      await recordFailedLogin(req, email);
    }
    throw error;
  }
};

const getMe = async (req, res) => {
  const user = await getCurrentUser(req.user.id);

  const response = new ApiResponse(200, "User fetched successfully.", {
    user,
  });

  return res.status(200).json(response);
};

const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const result = await changeUserPassword({
    userId: req.user.id,
    currentPassword,
    newPassword,
    sessionId: req.user.sessionId,
  });

  // The password change ended older sessions; keep this one with the fresh token.
  setSessionCookie(res, result.token);

  return res
    .status(200)
    .json(
      new ApiResponse(200, "Password updated successfully.", {
        message: result.message,
        user: result.user,
      }),
    );
};

const logoutOtherDevices = async (req, res) => {
  const count = req.user.sessionId
    ? await revokeAllSessions(req.user.id, undefined, { exceptSessionId: req.user.sessionId })
    : 0;
  return res
    .status(200)
    .json(new ApiResponse(200, "Other devices have been logged out.", { count }));
};

const logout = async (req, res) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : readSessionCookie(req);

  if (token) {
    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      // Invalid or expired tokens are still logged out by clearing the cookie.
    }

    if (decoded?.userId) {
      await revokeSession(decoded.sid, decoded.userId);
    }
  }

  clearSessionCookie(res);
  return res.status(200).json(new ApiResponse(200, "Logged out.", null));
};

export { register, login, getMe, changePassword, logout, logoutOtherDevices };
