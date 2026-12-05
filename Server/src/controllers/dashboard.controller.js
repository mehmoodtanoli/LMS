import ApiResponse from "../utils/ApiResponse.js";
import { getDashboardStatistics, getDuesList } from "../services/dashboard.service.js";

const getSummary = async (req, res) => {
  const statistics = await getDashboardStatistics({ user: req.user });
  return res.status(200).json(
    new ApiResponse(200, "Dashboard statistics fetched.", statistics)
  );
};

const getDues = async (req, res) => {
  const dues = await getDuesList({ user: req.user });
  return res.status(200).json(
    new ApiResponse(200, "Outstanding dues fetched.", dues)
  );
};

export { getSummary, getDues };