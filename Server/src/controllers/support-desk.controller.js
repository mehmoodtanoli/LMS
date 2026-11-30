import ApiResponse from "../utils/ApiResponse.js";
import {
  listDeskTickets,
  getDeskTicket,
  replyToTicket,
  setTicketStatus,
  listLabTickets,
  getLabTicket,
  replyToLabTicket,
} from "../services/support-desk.service.js";
import { registerLaboratoryWithAdmin } from "../services/lab-onboarding.service.js";

const listTickets = async (req, res) => {
  const result = await listDeskTickets({ actor: req.user, query: req.query });

  const response = new ApiResponse(
    200,
    "Support tickets fetched successfully.",
    { tickets: result.tickets },
    result.meta,
  );

  return res.status(200).json(response);
};

const getTicket = async (req, res) => {
  const ticket = await getDeskTicket({
    actor: req.user,
    ticketId: req.params.id,
  });

  const response = new ApiResponse(
    200,
    "Support ticket fetched successfully.",
    {
      ticket,
    },
  );

  return res.status(200).json(response);
};

const reply = async (req, res) => {
  const result = await replyToTicket({
    actor: req.user,
    ticketId: req.params.id,
    message: req.body?.message,
  });

  const response = new ApiResponse(201, "Reply sent successfully.", result);

  return res.status(201).json(response);
};

const changeStatus = async (req, res) => {
  const ticket = await setTicketStatus({
    actor: req.user,
    ticketId: req.params.id,
    status: req.body?.status,
  });

  const response = new ApiResponse(200, "Ticket status updated.", { ticket });

  return res.status(200).json(response);
};

const registerLaboratory = async (req, res) => {
  const result = await registerLaboratoryWithAdmin({
    actor: req.user,
    data: req.body,
  });

  const response = new ApiResponse(
    201,
    "Laboratory registered successfully.",
    result,
  );

  return res.status(201).json(response);
};

const listMyTickets = async (req, res) => {
  const result = await listLabTickets({ actor: req.user, query: req.query });

  const response = new ApiResponse(
    200,
    "Support tickets fetched successfully.",
    { tickets: result.tickets },
    result.meta,
  );

  return res.status(200).json(response);
};

const getMyTicket = async (req, res) => {
  const ticket = await getLabTicket({
    actor: req.user,
    ticketId: req.params.id,
  });

  const response = new ApiResponse(
    200,
    "Support ticket fetched successfully.",
    {
      ticket,
    },
  );

  return res.status(200).json(response);
};

const replyToMyTicket = async (req, res) => {
  const result = await replyToLabTicket({
    actor: req.user,
    ticketId: req.params.id,
    message: req.body?.message,
  });

  const response = new ApiResponse(201, "Reply sent successfully.", result);

  return res.status(201).json(response);
};

export {
  listTickets,
  getTicket,
  reply,
  changeStatus,
  registerLaboratory,
  listMyTickets,
  getMyTicket,
  replyToMyTicket,
};
