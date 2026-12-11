import ApiResponse from "../utils/ApiResponse.js";
import {
  createUser,
  listUsers,
  getUserById,
  updateUser,
  setUserStatus,
  resetUserPassword,
} from "../services/user.service.js";

const create = async (req, res) => {
  const user = await createUser({ actor: req.user, data: req.body });

  const response = new ApiResponse(201, "User created successfully.", {
    user,
  });

  return res.status(201).json(response);
};

const list = async (req, res) => {
  const result = await listUsers({ actor: req.user, query: req.query });

  const response = new ApiResponse(
    200,
    "Users fetched successfully.",
    { users: result.users },
    result.meta
  );

  return res.status(200).json(response);
};

const getById = async (req, res) => {
  const user = await getUserById({ actor: req.user, userId: req.params.id });

  const response = new ApiResponse(200, "User fetched successfully.", {
    user,
  });

  return res.status(200).json(response);
};

const update = async (req, res) => {
  const user = await updateUser({
    actor: req.user,
    userId: req.params.id,
    data: req.body,
  });

  const response = new ApiResponse(200, "User updated successfully.", {
    user,
  });

  return res.status(200).json(response);
};

const setStatus = async (req, res) => {
  const user = await setUserStatus({
    actor: req.user,
    userId: req.params.id,
    isActive: req.body.isActive,
  });

  const response = new ApiResponse(200, "User status updated.", { user });

  return res.status(200).json(response);
};

const resetPassword = async (req, res) => {
  const result = await resetUserPassword({
    actor: req.user,
    userId: req.params.id,
  });
  return res.status(200).json(
    new ApiResponse(200, "Password reset successfully.", result),
  );
};

export { create, list, getById, update, setStatus, resetPassword };
