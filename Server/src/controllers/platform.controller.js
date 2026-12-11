import ApiResponse from "../utils/ApiResponse.js";
import {
  getPlatformDashboard,
  getSubscription,
  updateSubscription,
  recordSubscriptionPayment,
  listDueSubscriptions,
} from "../services/platform.service.js";

const getDashboard = async (req, res) => {
  const statistics = await getPlatformDashboard();
  return res.status(200).json(
    new ApiResponse(200, "Platform statistics fetched.", statistics),
  );
};

const getLabSubscription = async (req, res) => {
  const subscription = await getSubscription({ laboratoryId: req.params.id });
  return res.status(200).json(
    new ApiResponse(200, "Subscription fetched.", subscription),
  );
};

const updateLabSubscription = async (req, res) => {
  const laboratory = await updateSubscription({
    actor: req.user,
    laboratoryId: req.params.id,
    data: req.body,
  });
  return res.status(200).json(
    new ApiResponse(200, "Subscription updated.", { laboratory }),
  );
};

const addSubscriptionPayment = async (req, res) => {
  const result = await recordSubscriptionPayment({
    actor: req.user,
    laboratoryId: req.params.id,
    data: req.body,
  });
  return res.status(201).json(
    new ApiResponse(201, "Subscription payment recorded.", result),
  );
};

const getDueSubscriptions = async (req, res) => {
  const laboratories = await listDueSubscriptions({ status: req.query.status });
  return res.status(200).json(
    new ApiResponse(200, "Subscriptions fetched.", { laboratories }),
  );
};

export {
  getDashboard,
  getLabSubscription,
  updateLabSubscription,
  addSubscriptionPayment,
  getDueSubscriptions,
};
