import ApiResponse from "../utils/ApiResponse.js";
import {
  createLaboratory,
  listLaboratories,
  getLaboratoryById,
  updateLaboratory,
  getLaboratoryProfile,
  updateLaboratoryProfile,
  setLaboratoryStatus,
} from "../services/laboratory.service.js";
import { registerLaboratoryWithAdmin } from "../services/lab-onboarding.service.js";

const create = async (req, res) => {
  const laboratory = await createLaboratory({ data: req.body, actor: req.user });

  const response = new ApiResponse(201, "Laboratory created successfully.", {
    laboratory,
  });

  return res.status(201).json(response);
};

const onboard = async (req, res) => {
  const result = await registerLaboratoryWithAdmin({
    actor: req.user,
    data: req.body,
  });
  return res.status(201).json(
    new ApiResponse(201, "Laboratory registered successfully.", result)
  );
};

const list = async (req, res) => {
  const result = await listLaboratories({ query: req.query });

  const response = new ApiResponse(
    200,
    "Laboratories fetched successfully.",
    { laboratories: result.laboratories },
    result.meta,
  );

  return res.status(200).json(response);
};

const getById = async (req, res) => {
  const laboratory = await getLaboratoryById({ laboratoryId: req.params.id });

  const response = new ApiResponse(200, "Laboratory fetched successfully.", {
    laboratory,
  });

  return res.status(200).json(response);
};

const update = async (req, res) => {
  const laboratory = await updateLaboratory({
    laboratoryId: req.params.id,
    data: req.body,
    actor: req.user,
  });

  const response = new ApiResponse(200, "Laboratory updated successfully.", {
    laboratory,
  });

  return res.status(200).json(response);
};

const setStatus = async (req, res) => {
  const laboratory = await setLaboratoryStatus({
    laboratoryId: req.params.id,
    isActive: req.body.isActive,
    actor: req.user,
  });

  const response = new ApiResponse(200, "Laboratory status updated.", {
    laboratory,
  });

  return res.status(200).json(response);
};

const getProfile = async (req, res) => {
  const laboratory = await getLaboratoryProfile({
    laboratoryId: req.user.laboratoryId,
  });

  return res.status(200).json(
    new ApiResponse(200, "Laboratory settings fetched successfully.", { laboratory })
  );
};

const updateProfile = async (req, res) => {
  const laboratory = await updateLaboratoryProfile({
    user: req.user,
    data: req.body,
  });

  return res.status(200).json(
    new ApiResponse(200, "Laboratory settings updated successfully.", { laboratory })
  );
};

export { create, onboard, list, getById, update, setStatus, getProfile, updateProfile };
